/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const {
  CodeGenerator,
  withAppDelegate,
  withMainApplication
} = require('expo/config-plugins');

const tag = 'react-strict-dom-pointer-events';

/**
 * Expo config plugin that turns on pointer events, which React Native doesn't
 * dispatch by default. Expo finds this file by its name.
 */
module.exports = function withReactStrictDOM(config) {
  config = withAppDelegate(config, (config) => {
    config.modResults.contents = CodeGenerator.mergeContents({
      src: config.modResults.contents,
      newSrc: '    RCTSetDispatchW3CPointerEvents(true)',
      tag,
      anchor: /let delegate = ReactNativeDelegate\(\)/,
      offset: 0,
      comment: '//'
    }).contents;
    return config;
  });

  config = withMainApplication(config, (config) => {
    config.modResults.contents = CodeGenerator.mergeContents({
      src: config.modResults.contents,
      newSrc:
        '    com.facebook.react.config.ReactFeatureFlags.dispatchPointerEvents = true',
      tag,
      anchor: /super\.onCreate\(\)/,
      offset: 1,
      comment: '//'
    }).contents;
    return config;
  });

  return config;
};
