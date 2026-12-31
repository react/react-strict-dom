/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const babelConfig = require('./jest/babelConfig.js');

module.exports = {
  collectCoverageFrom: [
    '<rootDir>/src/**/*.{js,jsx}',
    // exclude
    '!<rootDir>/src/**/__tests__/**',
    '!<rootDir>/src/native/css/typed-om/**',
    '!<rootDir>/src/shared/logUtils.js',
    '!<rootDir>/src/types/**'
  ],
  coverageThreshold: {
    global: {
      branches: 85,
      functions: 90,
      lines: 95,
      statements: 95
    }
  },
  projects: [
    {
      displayName: 'internals',
      fakeTimers: {
        enableGlobally: true
      },
      rootDir: process.cwd(),
      setupFiles: ['<rootDir>/tools/jest/setup.js'],
      snapshotFormat: {
        printBasicPrototype: false
      },
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/**/__tests__/**/*-test.js'],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig()]
      }
    },
    {
      displayName: 'react-strict-dom (DOM)',
      fakeTimers: {
        enableGlobally: true
      },
      moduleNameMapper: {
        '^react-strict-dom$': '<rootDir>/src/web/index.js'
      },
      rootDir: process.cwd(),
      setupFiles: ['<rootDir>/tools/jest/setup.js'],
      snapshotFormat: {
        printBasicPrototype: false
      },
      snapshotResolver: '<rootDir>/tools/jest/snapshot-resolver-web.js',
      testEnvironment: 'jsdom',
      testMatch: [
        '<rootDir>/tests/**/*-test.js',
        '<rootDir>/tests/**/*-test.web.js'
      ],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig(null, { target: 'web' })]
      }
    },
    {
      displayName: 'react-strict-dom (Native)',
      fakeTimers: {
        enableGlobally: true
      },
      moduleNameMapper: {
        '^react-strict-dom$': '<rootDir>/src/native/index.js'
      },
      rootDir: process.cwd(),
      setupFiles: ['<rootDir>/tools/jest/setup.js'],
      snapshotFormat: {
        printBasicPrototype: false
      },
      snapshotResolver: '<rootDir>/tools/jest/snapshot-resolver-native.js',
      testEnvironment: 'node',
      testMatch: [
        '<rootDir>/tests/**/*-test.js',
        '<rootDir>/tests/**/*-test.native.js'
      ],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig()]
      },
      // The animation tests use the source code of Animated
      transformIgnorePatterns: ['/node_modules/(?!react-native/)']
    },
    {
      displayName: 'react-strict-dom (Node)',
      fakeTimers: {
        enableGlobally: true
      },
      moduleNameMapper: {
        '^react-strict-dom/babel$': '<rootDir>/babel/index.js'
      },
      rootDir: process.cwd(),
      setupFiles: ['<rootDir>/tools/jest/setup.js'],
      snapshotFormat: {
        printBasicPrototype: false
      },
      snapshotResolver: '<rootDir>/tools/jest/snapshot-resolver-node.js',
      testEnvironment: 'node',
      testMatch: ['<rootDir>/tests/**/*-test.node.js'],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig()]
      }
    }
  ]
};
