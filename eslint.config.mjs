import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default tseslint.config(
  {
    ignores: [
      '.agents/**',
      '.claude/**',
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
      'samples-local/**',
      'output/**',
      'experiments/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'Math',
          property: 'random',
          message: 'Không gọi Math.random() trực tiếp trong src/. Hãy truyền RandomSource từ bên ngoài.',
        },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name='innerHTML']",
          message: 'Cấm dùng innerHTML để tránh XSS từ file tải lên.',
        },
        {
          selector: "MemberExpression[property.name='outerHTML']",
          message: 'Cấm dùng outerHTML để tránh XSS từ file tải lên.',
        },
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Cấm dùng dangerouslySetInnerHTML để tránh XSS từ file tải lên.',
        },
      ],
    },
  },
  {
    files: ['src/engine/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'self',
        'fetch',
        'crypto',
        'DOMParser',
        'Worker',
      ],
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '../docx',
                '../docx/*',
                '**/docx',
                '**/docx/*',
                '../export',
                '../export/*',
                '**/export',
                '**/export/*',
                '../worker',
                '../worker/*',
                '**/worker',
                '**/worker/*',
                '../ui',
                '../ui/*',
                '**/ui',
                '**/ui/*',
              ],
              message: 'src/engine không được import từ docx, export, worker hoặc ui.',
            },
            {
              group: ['@xmldom/*', 'fflate', 'react', 'react-dom'],
              message: 'src/engine phải là TypeScript thuần, không phụ thuộc thư viện ngoài.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/docx/**/*.ts', 'src/export/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        'DOMParser',
        'XMLSerializer',
        'document',
        'window',
      ],
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '../worker',
                '../worker/*',
                '**/worker',
                '**/worker/*',
                '../ui',
                '../ui/*',
                '**/ui',
                '**/ui/*',
              ],
              message: 'src/docx và src/export không được import từ worker hoặc ui.',
            },
            {
              group: ['react', 'react-dom'],
              message: 'src/docx và src/export không được import React.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/worker/**/*.ts'],
    rules: {
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['../ui', '../ui/*', '**/ui', '**/ui/*', 'react', 'react-dom'],
              message: 'src/worker không được import từ ui hoặc React.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-restricted-imports': 'off',
      '@typescript-eslint/no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: [
                '../docx',
                '../docx/*',
                '**/docx',
                '**/docx/*',
                '../export',
                '../export/*',
                '**/export',
                '**/export/*',
                '@xmldom/*',
                'fflate',
              ],
              message: 'src/ui không được import từ docx, export hoặc thư viện xử lý file.',
            },
            {
              group: ['../engine', '../engine/*', '**/engine', '**/engine/*'],
              allowTypeImports: true,
              message: 'src/ui chỉ được import type từ src/engine.',
            },
            {
              group: [
                '../worker/main',
                '../worker/main*',
                '../worker/mix-exam',
                '../worker/mix-exam*',
                '**/worker/main*',
                '**/worker/mix-exam*',
              ],
              message: 'src/ui chỉ được import worker/client và worker/protocol.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['tests/**/*.ts', '*.config.{ts,mjs}'],
    languageOptions: {
      globals: globals.node,
    },
  },
);
