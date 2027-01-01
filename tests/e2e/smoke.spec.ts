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
