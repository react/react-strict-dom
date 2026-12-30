/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const path = require('node:path');
const fs = require('node:fs');
const { normalize, resolve } = require('path');
const { globSync } = require('fast-glob');
const isGlob = require('is-glob');
const globParent = require('glob-parent');
const bundler = require('./bundler');
const createCache = require('./cache');

// Parses a glob pattern and extracts its base directory and pattern.
// Returns an object with `base` and `glob` properties.
function parseGlob(pattern) {
  // License: MIT
  // Based on:
  // https://github.com/chakra-ui/panda/blob/6ab003795c0b076efe6879a2e6a2a548cb96580e/packages/node/src/parse-glob.ts
  let glob = pattern;
  const base = globParent(pattern);

  if (base !== '.') {
    glob = pattern.substring(base.length);
    if (glob.charAt(0) === '/') {
      glob = glob.substring(1);
    }
  }

  if (glob.substring(0, 2) === './') {
    glob = glob.substring(2);
  }
  if (glob.charAt(0) === '/') {
    glob = glob.substring(1);
  }

  return { base, glob };
}

// Parses a file path or glob pattern into a PostCSS dependency message.
function parseDependency(fileOrGlob) {
  // License: MIT
  // Based on:
  // https://github.com/chakra-ui/panda/blob/6ab003795c0b076efe6879a2e6a2a548cb96580e/packages/node/src/parse-dependency.ts
  if (fileOrGlob.startsWith('!')) {
    return null;
  }

  let message = null;

  if (isGlob(fileOrGlob)) {
    const { base, glob } = parseGlob(fileOrGlob);
    message = { type: 'dir-dependency', dir: normalize(resolve(base)), glob };
  } else {
    message = { type: 'dependency', file: normalize(resolve(fileOrGlob)) };
  }

  return message;
}

// Creates a builder for transforming files and bundling styles
function createBuilder() {
  let config = null;

  // The transform of each file in the latest build: `mtimeMs` and a promise of
  // its style `rules`. Builds that run at the same time share these promises.
  let transforms = new Map();

  let cachePromise = null;

  // Configures the builder with the provided options.
  function configure(options) {
    config = options;
  }

  /// Retrieves the current configuration.
  function getConfig() {
    if (config == null) {
      throw new Error('Builder not configured');
    }
    return config;
  }

  // Finds the @-rule in the provided PostCSS root.
  function findAtRule(root) {
    let matchingAtRule = null;
    root.walkAtRules((atRule) => {
      if (atRule.name === 'react-strict-dom' && !atRule.params) {
        matchingAtRule = atRule;
      }
    });
    return matchingAtRule;
  }

  // Retrieves all files that match the include and exclude patterns.
  function getFiles() {
    const { cwd, include, exclude } = getConfig();
    return globSync(include, {
      onlyFiles: true,
      ignore: exclude,
      cwd
    });
  }

  // Creates the disk cache and restores the transforms it holds.
  async function loadCache() {
    const cache = await createCache(getConfig());
    for (const [file, mtimeMs, rules] of cache?.read() ?? []) {
      transforms.set(file, { mtimeMs, rules });
    }
    return cache;
  }

  // Extracts the style rules of a file.
  async function transformFile(filePath) {
    const { babelConfig, isDev } = getConfig();
    const contents = fs.readFileSync(filePath, 'utf-8');
    if (!bundler.shouldTransform(contents)) {
      return [];
    }
    return bundler.transform(filePath, contents, babelConfig, { isDev });
  }

  // Transforms the included files, bundles the CSS, and returns the result.
  async function build({ shouldSkipTransformError }) {
    const { cwd, useCSSLayers, useCache } = getConfig();

    const cache = useCache ? await (cachePromise ??= loadCache()) : null;

    const previousTransforms = transforms;
    const currentTransforms = new Map();
    transforms = currentTransforms;
    let hasNewTransforms = false;

    for (const file of getFiles()) {
      const filePath = path.resolve(cwd, file);
      const mtimeMs = fs.statSync(filePath, { throwIfNoEntry: false })?.mtimeMs;
      if (mtimeMs == null) {
        // Deleted after the glob found it
        continue;
      }

      const previous = previousTransforms.get(file);
      if (previous?.mtimeMs === mtimeMs) {
        currentTransforms.set(file, previous);
        continue;
      }

      hasNewTransforms = true;
      const transform = { mtimeMs, rules: null, hasError: false };
      transform.rules = transformFile(filePath).catch((error) => {
        if (!shouldSkipTransformError) {
          // Try again in the next build
          transform.mtimeMs = null;
          throw error;
        }
        console.warn(
          `[postcss-react-strict-dom] Failed to transform "${filePath}": ${error.message}`
        );
        transform.hasError = true;
        return previous?.rules ?? [];
      });
      currentTransforms.set(file, transform);
    }

    const rules = await Promise.all(
      Array.from(currentTransforms.values(), (transform) => transform.rules)
    );

    if (cache != null && hasNewTransforms) {
      cache.write(
        Array.from(currentTransforms, ([file, transform], index) => [
          file,
          // A new worker has to report the error again
          transform.hasError ? null : transform.mtimeMs,
          rules[index]
        ])
      );
    }

    return bundler.bundle(rules.flat(), { useCSSLayers });
  }

  // Retrieves the dependencies that PostCSS should watch.
  function getDependencies() {
    const { include } = getConfig();
    const dependencies = [];

    for (const fileOrGlob of include) {
      const dependency = parseDependency(fileOrGlob);
      if (dependency != null) {
        dependencies.push(dependency);
      }
    }

    return dependencies;
  }

  return {
    findAtRule,
    configure,
    build,
    getDependencies
  };
}

module.exports = createBuilder;
