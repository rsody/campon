module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  rootDir: '.',
  testMatch: ['<rootDir>/test/**/*.spec.ts'],
  transform: {
    '^.+\\.ts$': ['ts-jest', { transpileOnly: true, isolatedModules: true }],
  },
  moduleNameMapper: {
    '^@campon/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },
  testTimeout: 30000,
};
