import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function loadPreviewHeaders(): Record<string, string> {
  const headersPath = resolve(import.meta.dirname, 'public/_headers');
  const content = readFileSync(headersPath, 'utf8');
  const headers: Record<string, string> = {};
  let inRootRule = false;

  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trimEnd();
    if (!line || line.trimStart().startsWith('#')) continue;
    if (!line.startsWith(' ') && !line.startsWith('\t')) {
      inRootRule = line.trim() === '/*';
      continue;
    }
    if (!inRootRule) continue;
    const colonIndex = line.indexOf(':');
    if (colonIndex === -1) continue;
    const key = line.slice(0, colonIndex).trim();
    const value = line.slice(colonIndex + 1).trim();
    if (key) headers[key] = value;
  }
  return headers;
}

export default defineConfig({
  plugins: [react()],
  // The CSP blocks data: URLs, so every font must stay a file
  build: { assetsInlineLimit: 0 },
  worker: {
    format: 'es',
  },
  preview: {
    headers: loadPreviewHeaders(),
  },
});
