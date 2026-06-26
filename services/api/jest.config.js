module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  setupFiles: ['<rootDir>/test/setup-env.ts'],
  testMatch: ['<rootDir>/test/**/*.spec.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { transpileOnly: true, isolatedModules: true }],
  },
  moduleNameMapper: {
    '^@campon/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },
  testTimeout: 30000,
};
