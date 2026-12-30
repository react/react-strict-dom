/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

const reactStrictPreset = require('react-strict-dom/babel-preset');

module.exports = (api) => {
  const platform = api.caller((caller) => caller?.platform);

  if (platform === 'web') {
    return {
      presets: [
        ['@babel/preset-env', { modules: 'commonjs', targets: { node: '22' } }],
        ['@babel/preset-react', { runtime: 'automatic' }],
        [reactStrictPreset, { debug: false, dev: false, platform }]
      ]
    };
  }

  return { presets: ['@react-native/babel-preset'] };
};
