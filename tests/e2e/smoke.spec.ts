import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { buildSyntheticExamDocx } from '../support/build-docx';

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

  await expect(page.getByRole('heading', { name: 'NewMIX' })).toBeVisible();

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

  await expect(page.getByText('Đã đọc 2 câu hỏi.')).toBeVisible();
  await expect(page.getByText('Hợp lệ, sẵn sàng trộn')).toBeVisible();

  const mixButton = page.getByRole('button', { name: 'Trộn đề và tải ZIP' });
  await expect(mixButton).toBeEnabled();

  const downloadPromise = page.waitForEvent('download');
  await mixButton.click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('NewMIX-de-da-tron.zip');

  const downloadPath = await download.path();
  expect(downloadPath).not.toBeNull();
  const zipBytes = new Uint8Array(readFileSync(downloadPath!));
  const zipEntries = Object.keys(unzipSync(zipBytes));
  expect(zipEntries).toContain('Dap-an.xlsx');
  expect(zipEntries.filter((name) => name.endsWith('.docx')).length).toBe(4);

  expect(consoleErrors).toEqual([]);
  expect(externalRequests).toEqual([]);
  expect(outboundPostRequests).toEqual([]);
  expect(requestsAfterUpload).toEqual([]);
});

test('variant count and codes: clearing, typing and keeping the codes already entered', async ({ page }) => {
  await page.goto('/');
  const count = page.getByLabel('Số lượng đề (1–24):');
  await expect(page.getByLabel(/^Mã đề \d+$/)).toHaveCount(4);

  await page.getByLabel('Mã đề 1', { exact: true }).fill('201');
  await count.press('End');
  await count.press('Backspace');
  await expect(count).toHaveValue('');
  await count.pressSequentially('8');
  await expect(page.getByLabel(/^Mã đề \d+$/)).toHaveCount(8);
  await expect(page.getByLabel('Mã đề 1', { exact: true })).toHaveValue('201');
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
  await page.getByLabel('Số lượng đề (1–24):').fill('24');
  await page.getByRole('button', { name: 'Trộn đề và tải ZIP' }).click();
  await page.getByRole('button', { name: 'Hủy' }).click();

  await expect(page.getByText('Đã đọc 150 câu hỏi.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Trộn đề và tải ZIP' })).toBeEnabled();
});
