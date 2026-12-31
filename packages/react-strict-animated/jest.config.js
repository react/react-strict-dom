/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const babelConfig = require('../react-strict-dom/tools/jest/babelConfig.js');

module.exports = {
  projects: [
    {
      displayName: 'react-strict-animated (Web)',
      moduleNameMapper: {
        '^react-strict-dom$': '<rootDir>/../react-strict-dom/src/web/index.js'
      },
      rootDir: __dirname,
      coveragePathIgnorePatterns: [
        '/node_modules/',
        // Coverage counters are added before StyleX compiles the dynamic styles
        // in this file, and StyleX can't compile functions that contain them.
        '<rootDir>/src/web/components.js'
      ],
      setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
      testEnvironment: 'jsdom',
      testMatch: ['<rootDir>/src/web/**/__tests__/*-test.js'],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig(null, { target: 'web' })]
      }
    },
    {
      displayName: 'react-strict-animated (Native)',
      moduleNameMapper: {
        '^react-native$':
          '<rootDir>/../react-strict-dom/tests/__mocks__/react-native',
        '^react-strict-dom$':
          '<rootDir>/../react-strict-dom/src/native/index.js'
      },
      rootDir: __dirname,
      setupFiles: ['<rootDir>/../react-strict-dom/tools/jest/setup.js'],
      testEnvironment: 'node',
      testMatch: ['<rootDir>/src/native/**/__tests__/*-test.js'],
      transform: {
        '\\.[jt]sx?$': ['babel-jest', babelConfig()]
      }
    }
  ]
};
