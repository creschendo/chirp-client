// ESLint config (flat config, ESLint 9), like chirp-service's. Catches bugs (unused variables, undefined names,
// unreachable code) and breaks of React's hook rules; formatting is Prettier's job, so no style rules here.
import js from '@eslint/js';
import globals from 'globals';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  { ignores: ['node_modules/', 'dist/', 'coverage/'] },

  js.configs.recommended,

  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: globals.browser,
    },
    // shadcn/ui's generated components all start with `import * as React from 'react'` and don't use it; the CLI
    // writes it again on every add, so it's allowed rather than deleted.
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^React$' }] },
  },

  // jsx-uses-vars: a component used only in JSX (<PostCard />) counts as used; core no-unused-vars can't see that.
  // Hooks only at the top level of components and hooks, with complete effect dependency lists.
  {
    files: ['src/**/*.{js,jsx}'],
    plugins: { react, 'react-hooks': reactHooks },
    rules: {
      'react/jsx-uses-vars': 'error',
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },

  // Config files run in Node.
  {
    files: ['*.config.js'],
    languageOptions: { globals: globals.node },
  },
];
