/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const root = path.resolve(__dirname, '../../..');

/**
 * Bundles the production builds of React Strict DOM, React, and React Native or
 * React DOM so that they can run in Node.js.
 */
module.exports = mergeConfig(getDefaultConfig(__dirname), {
  // The cache ignores changes to the Babel preset of React Strict DOM
  cacheStores: [],
  // Metro's progress. Errors are still thrown.
  reporter: { update() {} },
  watchFolders: [root],
  resolver: {
    unstable_conditionNames: [],
    unstable_conditionsByPlatform: { ios: ['react-native'], web: ['browser'] },
    resolveRequest(context, moduleName, platform) {
      // The React Native runtime setup (timers, networking, error handling,
      // etc.) isn't needed. The host environment is provided by 'hosts'.
      if (moduleName === 'react-native/setup-env') {
        return { type: 'empty' };
      }
      // The renderers must use the exact React version they were built for
      if (/^react(-dom)?(\/|$)/.test(moduleName)) {
        return {
          type: 'sourceFile',
          filePath: require.resolve(moduleName, { paths: [__dirname] })
        };
      }
      return context.resolveRequest(
        { ...context, preferNativePlatform: platform !== 'web' },
        moduleName,
        platform
      );
    }
  },
  serializer: {
    getModulesRunBeforeMainModule: () => [],
    getPolyfills: () => []
  },
  transformer: {
    getTransformOptions: async (_, { platform }) => ({
      transform: {
        experimentalImportSupport: false,
        // The default for React Native, but not used by bundlers for web
        inlineRequires: platform !== 'web'
      }
    })
  }
});
