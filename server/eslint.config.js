import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['coverage/**', 'uploads/**', '.data/**', '.vercel/**'] },
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
    rules: {
      // Express recognises an error handler by its four parameters, so unused ones start with "_".
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
];
