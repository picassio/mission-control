module.exports = {
  root: true,
  env: {
    browser: true,
    es2020: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
  ],
  ignorePatterns: ['dist', '.eslintrc.cjs', 'convex', 'convex/_generated'],
  parser: '@typescript-eslint/parser',
  parserOptions: {
    ecmaVersion: 'latest',
    sourceType: 'module',
    ecmaFeatures: {
      jsx: true,
    },
  },
  plugins: ['react', 'react-hooks', '@typescript-eslint'],
  settings: {
    react: {
      version: 'detect',
    },
  },
  rules: {
    // File size limit - 700 lines max
    'max-lines': ['error', {
      max: 700,
      skipBlankLines: true,
      skipComments: true,
    }],
    
    // Function size limits
    'max-lines-per-function': ['warn', {
      max: 150,
      skipBlankLines: true,
      skipComments: true,
    }],
    
    // Complexity limits
    'complexity': ['warn', 15],
    'max-depth': ['warn', 4],
    'max-nested-callbacks': ['warn', 3],
    
    // React specific
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    'react-hooks/rules-of-hooks': 'error',
    'react-hooks/exhaustive-deps': 'warn',
    
    // TypeScript specific
    '@typescript-eslint/no-unused-vars': ['warn', { 
      argsIgnorePattern: '^_',
      varsIgnorePattern: '^_',
    }],
    '@typescript-eslint/no-explicit-any': 'warn',
    '@typescript-eslint/explicit-function-return-type': 'off',
    
    // General code quality
    'no-console': ['warn', { allow: ['warn', 'error'] }],
    'prefer-const': 'error',
    'no-var': 'error',
    'eqeqeq': ['error', 'always'],
    
    // No hardcoded values
    'no-magic-numbers': ['warn', {
      ignore: [
        -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, // small counts
        12, 15, 20, 24, 30, 50, 60, 100,         // common counts/time
        200, 255, 300, 365,                        // HTTP/limits/days
        1000, 1024,                                // ms-to-s, bytes-to-kb
        0.5,                                       // common fraction
      ],
      ignoreArrayIndexes: true,
      ignoreDefaultValues: true,
    }],
  },
  overrides: [
    // Scripts, CLI tools, and server-side code — relaxed rules
    {
      files: ['scripts/**/*.ts', 'bin/*'],
      rules: {
        'no-console': 'off',
        'no-magic-numbers': 'off',
        'max-lines-per-function': 'off',
        'max-lines': 'off',
        'complexity': 'off',
        'max-depth': 'off',
        'max-nested-callbacks': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
      },
    },
    // Test files — relaxed rules for test readability
    {
      files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts', 'src/test/**/*.ts', 'tests/**/*.ts', 'e2e/**/*.ts'],
      rules: {
        'no-console': 'off',
        'no-magic-numbers': 'off',
        'max-lines-per-function': 'off',
        'max-lines': 'off',
        'max-nested-callbacks': 'off',
        'max-depth': 'off',
        'complexity': 'off',
        '@typescript-eslint/no-explicit-any': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
      },
    },
    // Agent workspace files — not app code
    {
      files: ['agents/**/*.ts'],
      rules: {
        'no-console': 'off',
        'no-magic-numbers': 'off',
        'max-lines-per-function': 'off',
        'max-nested-callbacks': 'off',
        'complexity': 'off',
        '@typescript-eslint/no-unused-vars': 'off',
      },
    },
    // React components — allow longer functions for JSX-heavy components
    {
      files: ['src/components/**/*.tsx', 'src/pages/**/*.tsx'],
      rules: {
        'max-lines-per-function': ['warn', {
          max: 500,
          skipBlankLines: true,
          skipComments: true,
        }],
        'complexity': ['warn', 50],
      },
    },
    // Playwright config
    {
      files: ['playwright.config.ts'],
      rules: {
        'no-magic-numbers': 'off',
      },
    },
  ],
};
