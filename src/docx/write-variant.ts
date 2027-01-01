import type { Variant } from '../engine/model';
import { getDirectNodesForRange, splitParagraphAtBoundaries } from './inline';
import {
  ANSWER_MARKS,
  collectRuns,
  isFullyMarked,
  stripMarkFromRun,
  stripMarksFromParagraphMark,
} from './marks';
import { saveDocxPackage, type DocxPackage } from './package';
import { collectRelationshipIds, pruneTeacherParts } from './prune-parts';
import type { ExamDocument, OptionSpan, QuestionRecord } from './read-exam';
import {
  W_NS,
  XML_NS,
  findDirectWChild,
  getWAttr,
  isElement,
  isWElement,
  serializeXml,
  type XmlDocument,
  type XmlElement,
  type XmlNode,
} from './xml';

interface OptionSlot {
  readonly paragraph: XmlElement;
  readonly anchorNode: XmlNode | null;
}

interface PreparedQuestion {
  readonly record: QuestionRecord;
  readonly numberTextNode: XmlElement;
  readonly slots: readonly OptionSlot[];
  readonly optionContentNodes: ReadonlyMap<string, readonly XmlElement[]>;
}

interface PreparedState {
  readonly pkg: DocxPackage;
  readonly variantCodeTextNode: XmlElement;
  readonly questions: ReadonlyMap<string, PreparedQuestion>;
}

const preparedStates = new WeakMap<ExamDocument, PreparedState>();

const LETTERS = ['A', 'B', 'C', 'D'] as const;

function removeCacheNodes(root: XmlElement): void {
  const toRemove: XmlElement[] = [];
  const stack: XmlElement[] = [root];
  while (stack.length > 0) {
    const el = stack.pop()!;
    if (isWElement(el, 'lastRenderedPageBreak') || isWElement(el, 'proofErr')) {
      toRemove.push(el);
      continue;
    }
    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) {
        stack.push(child);
      }
    }
  }
  for (const el of toRemove) {
    el.parentNode?.removeChild(el);
  }
}

function cleanCrossQuestionBookmarks(doc: ExamDocument): void {
  const blockToQuestion = new Map<XmlNode, string>();
  for (const [qId, qRec] of doc.questions) {
    for (const blk of qRec.blocks) {
      blockToQuestion.set(blk, qId);
    }
  }

  function ownerQuestionId(node: XmlNode): string | null {
    let cur: XmlNode | null = node;
    while (cur && cur !== doc.body) {
      const qId = blockToQuestion.get(cur);
      if (qId !== undefined) return qId;
      cur = cur.parentNode;
    }
    return null;
  }

  const starts = new Map<string, { el: XmlElement; owner: string | null }>();
  const ends = new Map<string, { el: XmlElement; owner: string | null }>();

  const stack: XmlElement[] = [doc.body];
  while (stack.length > 0) {
    const el = stack.pop()!;
    if (isWElement(el, 'bookmarkStart')) {
      const id = getWAttr(el, 'id');
      if (id !== null) starts.set(id, { el, owner: ownerQuestionId(el) });
    } else if (isWElement(el, 'bookmarkEnd')) {
      const id = getWAttr(el, 'id');
      if (id !== null) ends.set(id, { el, owner: ownerQuestionId(el) });
    }
    for (let child = el.firstChild; child; child = child.nextSibling) {
      if (isElement(child)) stack.push(child);
    }
  }

  const allIds = new Set([...starts.keys(), ...ends.keys()]);
  for (const id of allIds) {
    const s = starts.get(id);
    const e = ends.get(id);
    const sameQuestion = s && e && s.owner !== null && s.owner === e.owner;
    const bothOutside = s && e && s.owner === null && e.owner === null;
    if (!sameQuestion && !bothOutside) {
      s?.el.parentNode?.removeChild(s.el);
      e?.el.parentNode?.removeChild(e.el);
    }
  }
}

function stripExcessContentMarks(
  options: readonly OptionSpan[],
  optionContentNodes: ReadonlyMap<string, readonly XmlElement[]>,
): void {
  const correctOpt = options.find((o) => o.isCorrect);
  if (!correctOpt) return;
  const contentOf = (o: OptionSpan) => optionContentNodes.get(o.optionId) ?? [];
  const correctNodes = contentOf(correctOpt);

  for (const mark of ANSWER_MARKS) {
    const onlyCorrectIsMarked =
      isFullyMarked(correctNodes, mark) &&
      options.every((o) => o.isCorrect || !isFullyMarked(contentOf(o), mark));
    if (onlyCorrectIsMarked) {
      for (const run of collectRuns(correctNodes)) stripMarkFromRun(run, mark);
    }
  }
}

/**
 * Temporary variant code header for M1; isolated so M4 can replace it with real header/footer.
 */
function insertTemporaryVariantCodeHeader(xmlDoc: XmlDocument, body: XmlElement): XmlElement {
  const p = xmlDoc.createElementNS(W_NS, 'w:p');
  const r = xmlDoc.createElementNS(W_NS, 'w:r');
  const rPr = xmlDoc.createElementNS(W_NS, 'w:rPr');
  const b = xmlDoc.createElementNS(W_NS, 'w:b');
  rPr.appendChild(b);
  r.appendChild(rPr);

  const t = xmlDoc.createElementNS(W_NS, 'w:t');
  t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
  t.textContent = 'Mã đề: ';
  r.appendChild(t);
  p.appendChild(r);

  body.insertBefore(p, body.firstChild);
  return t;
}

function prepareDocument(doc: ExamDocument): PreparedState {
  const existing = preparedStates.get(doc);
  if (existing) return existing;

  const { xmlDoc, body } = doc;

  // 1. Remove Word cache nodes
  removeCacheNodes(body);

  // 2. Remove group marker lines and explanation section, with the parts only they use
  const removedRelIds = collectRelationshipIds([...doc.groupMarkerNodes, ...doc.explanationNodes]);
  for (const node of doc.groupMarkerNodes) {
    node.parentNode?.removeChild(node);
  }
  for (const node of doc.explanationNodes) {
    node.parentNode?.removeChild(node);
  }

  for (const id of collectRelationshipIds([body])) removedRelIds.delete(id);
  const pkg = pruneTeacherParts(doc.pkg, removedRelIds);

  // 3. Clean bookmarks that cross question boundaries
  cleanCrossQuestionBookmarks(doc);

  // 4. Prepare every question: stem number + option labels & content slots
  const preparedQuestions = new Map<string, PreparedQuestion>();

  for (const [qId, qRec] of doc.questions) {
    // Split stem paragraph around question number
    const stemFlat = splitParagraphAtBoundaries(xmlDoc, qRec.stemParagraph, [
      qRec.numberStart,
      qRec.numberEnd,
    ]);
    const numNodes = getDirectNodesForRange(stemFlat, qRec.numberStart, qRec.numberEnd);
    let numberTextNode: XmlElement;
    const firstNumNode = numNodes[0];
    if (firstNumNode && isWElement(firstNumNode, 'r')) {
      const existingT = findDirectWChild(firstNumNode, 't');
      if (existingT) {
        numberTextNode = existingT;
      } else {
        numberTextNode = xmlDoc.createElementNS(W_NS, 'w:t');
        firstNumNode.appendChild(numberTextNode);
      }
      // Remaining digits may sit in other text nodes of this run, or in later runs
      for (let child = firstNumNode.firstChild; child; ) {
        const next = child.nextSibling;
        if (child !== numberTextNode && !isWElement(child, 'rPr')) firstNumNode.removeChild(child);
        child = next;
      }
      for (let i = 1; i < numNodes.length; i++) {
        numNodes[i]!.parentNode?.removeChild(numNodes[i]!);
      }
    } else {
      const run = xmlDoc.createElementNS(W_NS, 'w:r');
      numberTextNode = xmlDoc.createElementNS(W_NS, 'w:t');
      run.appendChild(numberTextNode);
      qRec.stemParagraph.insertBefore(run, qRec.stemParagraph.firstChild);
    }

    // Group options by paragraph so we split each paragraph once
    const optionsByParagraph = new Map<XmlElement, OptionSpan[]>();
    for (const opt of qRec.options) {
      const list = optionsByParagraph.get(opt.paragraph) ?? [];
      list.push(opt);
      optionsByParagraph.set(opt.paragraph, list);
    }

    const labelNodesByOptionId = new Map<string, XmlElement[]>();
    const contentNodesByOptionId = new Map<string, XmlElement[]>();
    const slotByOptionId = new Map<string, OptionSlot>();

    for (const [p, opts] of optionsByParagraph) {
      stripMarksFromParagraphMark(p);

      const boundaries: number[] = [];
      for (const opt of opts) {
        boundaries.push(opt.labelStart, opt.labelEnd, opt.contentStart, opt.contentEnd);
      }
      const flat = splitParagraphAtBoundaries(xmlDoc, p, boundaries);

      for (const opt of opts) {
        const labelNodes = getDirectNodesForRange(flat, opt.labelStart, opt.labelEnd);
        const contentNodes = getDirectNodesForRange(flat, opt.contentStart, opt.contentEnd);

        // Anchor is the sibling immediately after the last content node (or after last label node if empty)
        const lastNode =
          contentNodes.length > 0
            ? contentNodes[contentNodes.length - 1]!
            : labelNodes[labelNodes.length - 1];
        const anchorNode = lastNode ? lastNode.nextSibling : null;

        labelNodesByOptionId.set(opt.optionId, labelNodes);
        contentNodesByOptionId.set(opt.optionId, contentNodes);
        slotByOptionId.set(opt.optionId, { paragraph: p, anchorNode });
      }

      // Periods, spaces and tabs stay in place, so a mark left on them would point at a slot
      const contentNodes = new Set(opts.flatMap((o) => contentNodesByOptionId.get(o.optionId) ?? []));
      for (let node = p.firstChild; node; node = node.nextSibling) {
        if (isElement(node) && isWElement(node, 'r') && !contentNodes.has(node)) {
          for (const mark of ANSWER_MARKS) stripMarkFromRun(node, mark);
        }
      }
    }

    // Pick a clean template rPr from an INCORRECT option's label run
    let cleanLabelRPr: XmlElement | null = null;
    for (const opt of qRec.options) {
      if (opt.isCorrect) continue;
      const lblNodes = labelNodesByOptionId.get(opt.optionId) ?? [];
      const firstRun = lblNodes.find((n) => isWElement(n, 'r'));
      if (firstRun) {
        const rPr = findDirectWChild(firstRun, 'rPr');
        if (rPr) {
          cleanLabelRPr = rPr.cloneNode(true) as XmlElement;
          for (const mark of ANSWER_MARKS) mark.strip(cleanLabelRPr);
        }
        break;
      }
    }

    // Rewrite all 4 labels with identical clean rPr
    const slots: OptionSlot[] = [];
    for (let i = 0; i < qRec.options.length; i++) {
      const opt = qRec.options[i]!;
      const lblNodes = labelNodesByOptionId.get(opt.optionId) ?? [];
      const letter = LETTERS[i] ?? opt.letter;

      const newLabelRun = xmlDoc.createElementNS(W_NS, 'w:r');
      if (cleanLabelRPr) {
        newLabelRun.appendChild(cleanLabelRPr.cloneNode(true));
      }
      const newT = xmlDoc.createElementNS(W_NS, 'w:t');
      newT.setAttributeNS(XML_NS, 'xml:space', 'preserve');
      newT.textContent = `${letter}. `;
      newLabelRun.appendChild(newT);

      const firstLbl = lblNodes[0];
      if (firstLbl && firstLbl.parentNode) {
        firstLbl.parentNode.insertBefore(newLabelRun, firstLbl);
        for (const oldNode of lblNodes) {
          oldNode.parentNode?.removeChild(oldNode);
        }
      }

      const slot = slotByOptionId.get(opt.optionId);
      if (slot) {
        slots.push(slot);
      }
    }

    // Strip excess underline/red on correct option content if whole content was marked
    stripExcessContentMarks(qRec.options, contentNodesByOptionId);

    preparedQuestions.set(qId, {
      record: qRec,
      numberTextNode,
      slots,
      optionContentNodes: contentNodesByOptionId,
    });
  }

  // 5. Insert temporary variant code header
  const variantCodeTextNode = insertTemporaryVariantCodeHeader(xmlDoc, body);

  const state: PreparedState = {
    pkg,
    variantCodeTextNode,
    questions: preparedQuestions,
  };
  preparedStates.set(doc, state);
  doc.prepared = true;
  return state;
}

export function writeVariant(document: ExamDocument, variant: Variant): Uint8Array {
  const state = prepareDocument(document);
  const { body } = document;

  // Update variant code header
  state.variantCodeTextNode.textContent = `Mã đề: ${variant.code}`;

  // Detach all questions' blocks and all option content nodes first
  for (const pq of state.questions.values()) {
    for (const blk of pq.record.blocks) {
      blk.parentNode?.removeChild(blk);
    }
    for (const nodes of pq.optionContentNodes.values()) {
      for (const n of nodes) {
        n.parentNode?.removeChild(n);
      }
    }
  }

  const groupMap = new Map(document.groups.map((g) => [g.id, g]));

  // Place questions and options in absolute positions according to Variant
  for (const placedGroup of variant.groups) {
    const groupRec = groupMap.get(placedGroup.groupId);
    const afterAnchor = groupRec?.staticAfterNode ?? null;

    for (const placedQ of placedGroup.questions) {
      const pq = state.questions.get(placedQ.questionId);
      if (!pq) {
        throw new Error(`Không tìm thấy câu hỏi ${placedQ.questionId} trong tài liệu.`);
      }

      // Update question number
      pq.numberTextNode.textContent = String(placedQ.number);

      // Reinsert option contents into slots A..D
      for (let slotIdx = 0; slotIdx < placedQ.optionIds.length; slotIdx++) {
        const optId = placedQ.optionIds[slotIdx]!;
        const slot = pq.slots[slotIdx];
        const contentNodes = pq.optionContentNodes.get(optId);
        if (!slot || !contentNodes) continue;
        for (const node of contentNodes) {
          slot.paragraph.insertBefore(node, slot.anchorNode);
        }
      }

      // Reinsert question blocks into body
      for (const blk of pq.record.blocks) {
        body.insertBefore(blk, afterAnchor);
      }
    }
  }

  const updatedXml = serializeXml(document.xmlDoc);
  return saveDocxPackage(state.pkg, updatedXml);
}
