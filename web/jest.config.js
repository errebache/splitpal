const nextJest = require('next/jest');

const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: ['**/__tests__/**/*.test.{ts,tsx}'],
  moduleNameMapper: {
    '^tamagui$': '<rootDir>/__mocks__/tamagui.js',
    '^@/(.*)$': '<rootDir>/$1',
  },
  testTimeout: 30000,
});
