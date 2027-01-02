import { describe, expect, it } from 'vitest';
import { ESLint } from 'eslint';
import { resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '../..');
const eslint = new ESLint({ cwd: projectRoot });

async function lintSnippet(code: string, relativePath: string): Promise<string[]> {
  const results = await eslint.lintText(code, {
    filePath: resolve(projectRoot, relativePath),
  });
  return results.flatMap((r) => r.messages.map((m) => m.ruleId ?? m.message));
}

describe('ESLint module boundaries', () => {
  it('blocks engine from importing docx', async () => {
    const rules = await lintSnippet(
      "import { readExam } from '../docx/read-exam';\nexport const x = readExam;\n",
      'src/engine/bad-import.ts',
    );
    expect(rules).toContain('@typescript-eslint/no-restricted-imports');
  });

  it('blocks engine from importing ui', async () => {
    const rules = await lintSnippet(
      "import { App } from '../ui/App';\nexport const x = App;\n",
      'src/engine/bad-ui.ts',
    );
    expect(rules).toContain('@typescript-eslint/no-restricted-imports');
  });

  it('blocks engine from accessing document', async () => {
    const rules = await lintSnippet(
      'export const title = document.title;\n',
      'src/engine/bad-dom.ts',
    );
    expect(rules).toContain('no-restricted-globals');
  });

  it('blocks docx from using DOMParser', async () => {
    const rules = await lintSnippet(
      'export const p = new DOMParser();\n',
      'src/docx/bad-domparser.ts',
    );
    expect(rules).toContain('no-restricted-globals');
  });

  it('blocks ui from importing docx', async () => {
    const rules = await lintSnippet(
      "import { readExam } from '../docx/read-exam';\nexport const x = readExam;\n",
      'src/ui/bad-docx.ts',
    );
    expect(rules).toContain('@typescript-eslint/no-restricted-imports');
  });

  it('allows ui to import types from engine, blocks runtime imports', async () => {
    const typeOnlyRules = await lintSnippet(
      "import type { Issue } from '../engine/model';\nexport type MyIssue = Issue;\n",
      'src/ui/ok-type.ts',
    );
    expect(typeOnlyRules).not.toContain('@typescript-eslint/no-restricted-imports');

    const valueRules = await lintSnippet(
      "import { createVariant } from '../engine/shuffle';\nexport const x = createVariant;\n",
      'src/ui/bad-value.ts',
    );
    expect(valueRules).toContain('@typescript-eslint/no-restricted-imports');
  });

  it('blocks Math.random everywhere in src', async () => {
    const rules = await lintSnippet(
      'export const r = Math.random();\n',
      'src/engine/bad-random.ts',
    );
    expect(rules).toContain('no-restricted-properties');
  });

  it('blocks innerHTML and dangerouslySetInnerHTML', async () => {
    const innerHtmlRules = await lintSnippet(
      'export function set(el: HTMLElement) { el.innerHTML = "x"; }\n',
      'src/ui/bad-xss.ts',
    );
    expect(innerHtmlRules).toContain('no-restricted-syntax');

    const reactXssRules = await lintSnippet(
      'export function Comp() { return <div dangerouslySetInnerHTML={{ __html: "x" }} />; }\n',
      'src/ui/bad-react-xss.tsx',
    );
    expect(reactXssRules).toContain('no-restricted-syntax');
  });
});
