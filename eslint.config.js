// Lint: TypeScript sources with the recommended rules. Legacy screens are checked for real errors only.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['electron/**', '**/*.cjs', 'dist/**', 'node_modules/**', 'public/**', 'scripts/**', '_to_delete/**', '*.config.*'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-unused-vars': 'off',
      '@typescript-eslint/no-unused-expressions': 'off',
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      '@typescript-eslint/no-require-imports': 'off',
      'no-empty': 'off',
      'prefer-const': 'off',
    },
  },
);
