module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/__tests__/**/*.test.ts'],
  setupFilesAfterEnv: ['<rootDir>/src/__tests__/setup.ts'],
  testTimeout: 60000,
  transform: {
    '^.+\\.ts$': ['ts-jest', {
      tsconfig: { strict: false },
      diagnostics: false,
    }],
  },
  moduleNameMapper: {
    '^twilio$': '<rootDir>/src/__mocks__/twilio.js',
    '^uuid$': '<rootDir>/src/__mocks__/uuid.js',
  },
};
