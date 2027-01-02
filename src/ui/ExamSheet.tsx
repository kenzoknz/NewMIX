import { memo, useState } from 'react';
import type { Issue, PreviewQuestion, PreviewSegment } from '../engine/model';
import { AlertIcon, CheckIcon } from './Icons';
import { formatIssueText } from './messages';

const PLACEHOLDER: Record<Exclude<PreviewSegment['kind'], 'text'>, string> = {
  formula: 'công thức',
  image: 'hình',
  table: 'bảng',
  symbol: 'kí hiệu',
};

function Segments({ items }: { items: readonly PreviewSegment[] }) {
  return items.map((s, i) => {
    if (s.kind !== 'text') {
      return (
        <span key={i} className="placeholder">
          {PLACEHOLDER[s.kind]}
        </span>
      );
    }
    const text = s.underline ? <u>{s.text}</u> : s.text;
    if (s.script === 'sub') return <sub key={i}>{text}</sub>;
    if (s.script === 'super') return <sup key={i}>{text}</sup>;
    return <span key={i}>{text}</span>;
  });
}

const QuestionItem = memo(function QuestionItem({
  question,
  issues,
  showAnswers,
}: {
  question: PreviewQuestion;
  issues: readonly Issue[];
  showAnswers: boolean;
}) {
  return (
    <li id={question.id} className={`question${issues.length > 0 ? ' has-issue' : ''}`} tabIndex={-1}>
      <h3>Câu {question.number}</h3>
      <div className="question-body">
        {question.stem.map((paragraph, i) => (
          <p key={i}>
            <Segments items={paragraph} />
          </p>
        ))}
        <ol className="options">
          {question.options.map((o, i) => {
            const marked = showAnswers && o.correct;
            return (
              <li key={i} className={marked ? 'is-correct' : undefined}>
                <span className="option-letter">{o.letter}.</span>
                <span className="option-content">
                  <Segments items={o.content} />
                </span>
                {marked && (
                  <span className="option-mark">
                    <CheckIcon />
                    <span className="sr-only">Đáp án đúng</span>
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        {issues.map((issue, i) => (
          <p key={i} className="question-issue">
            <AlertIcon />
            <span>{formatIssueText(issue)}</span>
          </p>
        ))}
      </div>
    </li>
  );
});

const NO_ISSUES: readonly Issue[] = [];

interface Props {
  readonly questions: readonly PreviewQuestion[];
  readonly issues: readonly Issue[];
}

export function ExamSheet({ questions, issues }: Props) {
  const [showAnswers, setShowAnswers] = useState(true);

  const byNumber = new Map<number, Issue[]>();
  // The same mistake often repeats across the whole exam, so the summary lists it once
  const byMessage = new Map<string, Set<number>>();
  for (const issue of issues) {
    const message = formatIssueText(issue);
    const numbers = byMessage.get(message) ?? new Set<number>();
    byMessage.set(message, numbers);
    if (issue.questionNumber === undefined) continue;
    numbers.add(issue.questionNumber);
    byNumber.set(issue.questionNumber, [...(byNumber.get(issue.questionNumber) ?? []), issue]);
  }

  function goTo(questionNumber: number): void {
    const target = questions.find((q) => q.number === questionNumber);
    const el = target && document.getElementById(target.id);
    el?.scrollIntoView({ block: 'center' });
    el?.focus({ preventScroll: true });
  }

  const hasPlaceholder = questions.some((q) =>
    [...q.stem, ...q.options.map((o) => o.content)].some((items) => items.some((s) => s.kind !== 'text')),
  );

  return (
    <section className="exam" aria-label="Đề gốc">
      <div className="exam-head">
        <h2>Đã đọc {questions.length} câu hỏi</h2>
        {questions.length > 0 && (
          <label className="switch">
            <input
              type="checkbox"
              role="switch"
              checked={showAnswers}
              onChange={(e) => setShowAnswers(e.target.checked)}
            />
            <span className="switch-track" aria-hidden="true" />
            Hiện đáp án đúng
          </label>
        )}
      </div>

      {issues.length > 0 && (
        <div className="issues" role="alert">
          <h3>{issues.length} lỗi cần sửa trong Word</h3>
          <ul aria-label="Danh sách lỗi">
            {[...byMessage].map(([message, numbers]) => (
              <li key={message}>
                <p>{message}</p>
                {numbers.size > 0 && (
                  <p className="issue-questions">
                    {[...numbers].map((n) => (
                      <button key={n} type="button" className="link" onClick={() => goTo(n)}>
                        Câu {n}
                      </button>
                    ))}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p>
            Sửa xong, lưu file rồi bấm “Tải lại file đã sửa”. Chưa rõ cách gõ thì xem{' '}
            <button type="button" className="link" popoverTarget="guide">
              hướng dẫn soạn đề
            </button>
            .
          </p>
        </div>
      )}

      {hasPlaceholder && (
        <p className="preview-note">
          Công thức, hình và bảng chỉ hiện thành nhãn ở đây. Trong file Word tải về, chúng vẫn còn nguyên.
        </p>
      )}

      {questions.length > 0 && (
        <ol className="sheet">
          {questions.map((q) => (
            <QuestionItem
              key={q.id}
              question={q}
              issues={byNumber.get(q.number) ?? NO_ISSUES}
              showAnswers={showAnswers}
            />
          ))}
        </ol>
      )}
    </section>
  );
}
