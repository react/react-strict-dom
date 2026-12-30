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
 * Bundles the production builds of React Strict DOM, React Native, and React
 * Native's Fabric renderer so that they can run in Node.js.
 */
module.exports = mergeConfig(getDefaultConfig(__dirname), {
  watchFolders: [root],
  resolver: {
    resolveRequest(context, moduleName, platform) {
      // The React Native runtime setup (timers, networking, error handling,
      // etc.) isn't needed. The host environment is provided by 'host.js'.
      if (moduleName.endsWith('ReactNativePrivateInitializeCore')) {
        return { type: 'empty' };
      }
      // The renderer must use the exact React version it was built for
      if (moduleName === 'react' || moduleName.startsWith('react/')) {
        return {
          type: 'sourceFile',
          filePath: require.resolve(moduleName, { paths: [__dirname] })
        };
      }
      return context.resolveRequest(context, moduleName, platform);
    }
  },
  serializer: {
    getModulesRunBeforeMainModule: () => [],
    getPolyfills: () => []
  }
});
