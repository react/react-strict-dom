/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const babel = require('@babel/core');
const stylexBabelPlugin = require('@stylexjs/babel-plugin');

// Determines if the source code should be transformed
function shouldTransform(sourceCode) {
  return sourceCode.includes('react-strict-dom');
}

// Transforms the source code using Babel and returns the extracted styles.
async function transform(id, sourceCode, babelConfig, { isDev }) {
  const result = await babel.transformAsync(sourceCode, {
    filename: id,
    caller: {
      name: 'postcss-react-strict-dom',
      platform: 'web',
      isDev
    },
    ...babelConfig
  });

  // The result is null for files that Babel is configured to ignore
  return result?.metadata.stylex ?? [];
}

// Bundles style rules into a single CSS string.
function bundle(rules, { useCSSLayers }) {
  return stylexBabelPlugin.processStylexRules(rules, {
    useLayers: useCSSLayers
  });
}

module.exports = { shouldTransform, transform, bundle };
