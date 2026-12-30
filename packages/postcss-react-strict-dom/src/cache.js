/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const babel = require('@babel/core');
const stylexPackage = require('@stylexjs/babel-plugin/package.json');
const { version } = require('../package.json');

// Returns a key for everything but the source files that can change the
// styles, or null if that can't be known.
async function getKey({ cwd, babelConfig }) {
  try {
    const config = JSON.stringify(babelConfig, (_, value) => {
      if (typeof value === 'function') {
        throw new Error('Functions have no stable key');
      }
      return value instanceof RegExp ? String(value) : value;
    });
    const { files } = await babel.loadPartialConfigAsync({
      filename: path.join(cwd, 'index.js'),
      ...babelConfig
    });
    const configFiles = Array.from(files, (file) => [
      file,
      fs.statSync(file).mtimeMs
    ]);
    return JSON.stringify([
      // The dev server, so that a restart always clears the cache
      process.ppid,
      version,
      stylexPackage.version,
      config,
      configFiles
    ]);
  } catch {
    return null;
  }
}

// Creates a disk cache for the style rules of each file, or returns null if
// the configuration can't be cached.
module.exports = async function createCache(config) {
  const key = await getKey(config);
  if (key == null) {
    return null;
  }

  const cacheFile = path.join(
    config.cwd,
    'node_modules/.cache/postcss-react-strict-dom.json'
  );

  function read() {
    try {
      const cache = JSON.parse(fs.readFileSync(cacheFile, 'utf-8'));
      return cache.key === key ? cache.files : [];
    } catch {
      return [];
    }
  }

  function write(files) {
    // Rename a temporary file so that other workers never read a partial one
    const tempFile = `${cacheFile}.${crypto.randomUUID()}`;
    try {
      fs.mkdirSync(path.dirname(cacheFile), { recursive: true });
      fs.writeFileSync(tempFile, JSON.stringify({ key, files }));
      fs.renameSync(tempFile, cacheFile);
    } catch {
      fs.rmSync(tempFile, { force: true });
    }
  }

  return { read, write };
};
