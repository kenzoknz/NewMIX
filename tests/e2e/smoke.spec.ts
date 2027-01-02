import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { buildSyntheticExamDocx, type SyntheticQuestionSpec } from '../support/build-docx';

const validQuestion = (number: number): SyntheticQuestionSpec => ({
  number,
  stem: `Hỏi ${number}?`,
  options: [{ content: 'a', correct: true }, { content: 'b' }, { content: 'c' }, { content: 'd' }],
});

async function uploadExam(page: Page, questions: readonly SyntheticQuestionSpec[]): Promise<void> {
  await page.locator('input[type="file"]').setInputFiles({
    name: 'de.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(buildSyntheticExamDocx({ groups: [{ tag: '<g3>', questions }] })),
  });
}

test('loads app with CSP header, mixes uploaded DOCX offline, and downloads ZIP with zero outbound requests', async ({
  page,
  baseURL,
}) => {
  const consoleErrors: string[] = [];
  const externalRequests: string[] = [];
  const outboundPostRequests: string[] = [];
  const origin = new URL(baseURL ?? 'http://127.0.0.1:4173').origin;

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(origin) && !url.startsWith('blob:') && !url.startsWith('data:')) {
      externalRequests.push(url);
    }
    if (req.method() !== 'GET' && req.method() !== 'HEAD') {
      outboundPostRequests.push(`${req.method()} ${url}`);
    }
  });

  const response = await page.goto('/');
  expect(response).not.toBeNull();
  expect(response?.status()).toBe(200);

  const csp = response?.headers()['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("script-src 'self'");
  expect(csp).toContain("worker-src 'self'");
  expect(csp).toContain("connect-src 'self'");

  await expect(page.getByRole('heading', { name: 'Trộn đề trắc nghiệm từ file Word' })).toBeVisible();
  await expect(page.getByText('NewMIX', { exact: true })).toBeVisible();
  // The upload page explains how to type the exam and has nothing else to fill in
  await expect(page.getByRole('heading', { name: 'Cách soạn đề gốc' })).toBeVisible();
  await expect(page.getByLabel('Số lượng đề')).toHaveCount(0);
  await page.waitForLoadState('networkidle');

  // Record request count before uploading exam file
  const requestsAfterUpload: string[] = [];
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith('blob:') && !url.startsWith('data:')) {
      requestsAfterUpload.push(`${req.method()} ${url}`);
    }
  });

  const syntheticDocx = buildSyntheticExamDocx({
    groups: [
      {
        tag: '<g3>',
        questions: [
          {
            number: 1,
            stem: '2 + 2 bằng mấy?',
            options: [
              { content: '3' },
              { content: '4', correct: true },
              { content: '5' },
              { content: '6' },
            ],
          },
          {
            number: 2,
            stem: 'Thủ đô của Việt Nam là gì?',
            options: [
              { content: 'Hà Nội', correct: true },
              { content: 'Huế' },
              { content: 'Đà Nẵng' },
              { content: 'Cần Thơ' },
            ],
          },
        ],
      },
    ],
  });

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({
    name: 'de-thu.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(syntheticDocx),
  });

  await expect(page.getByText('Đã đọc 2 câu hỏi')).toBeVisible();
  await expect(page.getByText('Hợp lệ, sẵn sàng trộn')).toBeVisible();

  // The exam is shown back with its marked answers
  const first = page.getByRole('listitem').filter({ hasText: '2 + 2 bằng mấy?' });
  await expect(first.getByRole('listitem').filter({ hasText: 'Đáp án đúng' })).toContainText('B.4');
  await page.getByRole('switch', { name: 'Hiện đáp án đúng' }).uncheck({ force: true });
  await expect(page.getByText('Đáp án đúng', { exact: true })).toHaveCount(0);

  const mixButton = page.getByRole('button', { name: 'Trộn đề và tải ZIP' });
  await expect(mixButton).toBeEnabled();

  const downloadPromise = page.waitForEvent('download');
  await mixButton.click();
  const download = await downloadPromise;
  // Each mix gets its own name, and the page names the file it has just saved
  expect(download.suggestedFilename()).toMatch(/^NewMIX-\d{2}-\d{2}-\d{4}-\d{2}h\d{2}m\d{2}\.zip$/);
  await expect(page.locator('.done')).toContainText(download.suggestedFilename());
  await expect(page.getByText('Đã trộn xong 4 đề.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tải lại file ZIP' })).toBeVisible();

  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const zipBytes = new Uint8Array(readFileSync(downloadPath!));
  const zipEntries = Object.keys(unzipSync(zipBytes));
  expect(zipEntries).toContain('Dap-an.xlsx');
  expect(zipEntries.filter((name) => name.endsWith('.docx')).length).toBe(4);

  // A finished ZIP is no longer offered once the settings differ from it
  await page.getByRole('button', { name: 'Thêm một đề' }).click();
  await expect(page.getByRole('button', { name: 'Tải lại file ZIP' })).toHaveCount(0);
  await expect(mixButton).toBeEnabled();

  expect(consoleErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  expect(outboundPostRequests).toEqual([]);
  expect(requestsAfterUpload).toEqual([]);
});

test('variant count and codes: clearing, typing and keeping the codes already entered', async ({ page }) => {
  await page.goto('/');
  await uploadExam(page, [validQuestion(1)]);
  const count = page.getByLabel('Số lượng đề');
  await expect(page.getByLabel(/^Mã đề \d+$/)).toHaveCount(4);

  await page.getByLabel('Mã đề 1', { exact: true }).fill('201');
  await count.press('End');
  await count.press('Backspace');
  await expect(count).toHaveValue('');
  await count.pressSequentially('8');
  await expect(page.getByLabel(/^Mã đề \d+$/)).toHaveCount(8);
  await expect(page.getByLabel('Mã đề 1', { exact: true })).toHaveValue('201');

  await page.getByRole('button', { name: 'Thêm một đề' }).click();
  await expect(count).toHaveValue('9');
  await page.getByLabel('Mã đề 2', { exact: true }).fill('201');
  await expect(page.getByLabel('Mã đề 2', { exact: true })).toHaveAttribute('aria-invalid', 'true');
  await page.getByRole('button', { name: 'Sửa mã đề' }).click();
  await expect(page.getByLabel('Mã đề 2', { exact: true })).toBeFocused();
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toBeDisabled();

  // Typing "12" passes through "1", which must not lose the codes after the first
  await page.getByLabel('Mã đề 2', { exact: true }).fill('202');
  await count.fill('1');
  await count.fill('12');
  await expect(page.getByLabel(/^Mã đề \d+$/)).toHaveCount(12);
  await expect(page.getByLabel('Mã đề 2', { exact: true })).toHaveValue('202');
  // Typing "30" passes through "3": leaving the field must not quietly mix 3 exams
  await count.fill('3');
  await count.fill('30');
  await count.blur();
  await expect(count).toHaveValue('30');
  await expect(count).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toBeDisabled();
  await page.getByRole('button', { name: 'Sửa số lượng đề' }).click();
  await expect(count).toBeFocused();
  await count.fill('5');
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toBeEnabled();
});

test('an exam with a missing answer shows the error at its question and blocks mixing', async ({ page }) => {
  await page.goto('/');
  const broken = (n: number) => ({
    ...validQuestion(n),
    options: validQuestion(n).options.map(({ content }) => ({ content })),
  });
  await uploadExam(page, [validQuestion(1), broken(2), broken(3)]);

  // One line per kind of mistake, with a link to each question
  await expect(page.getByRole('list', { name: 'Danh sách lỗi' }).getByRole('listitem')).toHaveCount(1);
  await expect(page.getByRole('heading', { name: '2 lỗi cần sửa trong Word' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Tải lại file đã sửa' })).toBeEnabled();
  await page.getByRole('button', { name: 'Câu 2', exact: true }).click();
  const question = page.locator('.question').nth(1);
  await expect(question).toBeFocused();
  await expect(question).toContainText('Chưa đánh dấu đáp án đúng');
});

test('a file that is not a DOCX keeps the upload page and explains why', async ({ page }) => {
  await page.goto('/');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'de.docx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from('không phải zip'),
  });
  await expect(page.getByRole('alert')).toContainText('File này không phải .docx hoặc đã hỏng');
  await expect(page.getByRole('button', { name: 'Chọn file Word' })).toBeEnabled();
});

test('cancelling a mix keeps the exam loaded and ready', async ({ page }) => {
  await page.goto('/');
  const questions = Array.from({ length: 150 }, (_, i) => ({
    number: i + 1,
    stem: `Hỏi ${i + 1}?`,
    options: [{ content: 'a', correct: true }, { content: 'b' }, { content: 'c' }, { content: 'd' }],
  }));
  await page.locator('input[type="file"]').setInputFiles({
    name: 'de.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    buffer: Buffer.from(buildSyntheticExamDocx({ groups: [{ tag: '<g3>', questions }] })),
  });
  await page.getByLabel('Số lượng đề').fill('24');
  await page.getByRole('button', { name: 'Trộn đề và tải ZIP' }).click();
  await page.getByRole('button', { name: 'Hủy' }).click();

  await expect(page.getByText('Đã đọc 150 câu hỏi')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toBeEnabled();
});
