#!/usr/bin/env node

/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 */

const fsPromises = require('fs/promises');
const monorepoPackage = require('../../package.json');
const path = require('path');
const translate = require('flow-api-translator');
const yargs = require('yargs/yargs');

// Tests aren't part of the published types
const ignoredDirs = ['__tests__', 'flowtests'];

async function generateTypes(inputDir, outputDir) {
  await fsPromises.mkdir(outputDir, { recursive: true });
  const dirents = await fsPromises.readdir(inputDir, { withFileTypes: true });
  const names = dirents.map((dirent) => dirent.name);

  for (const dirent of dirents) {
    const { name } = dirent;
    const inputPath = path.join(inputDir, name);

    if (dirent.isDirectory()) {
      if (!ignoredDirs.includes(name)) {
        await generateTypes(inputPath, path.join(outputDir, name));
      }
      continue;
    }

    // A '.js.flow' file defines the types of the '.js' file next to it
    if (!/\.js(\.flow)?$/.test(name) || names.includes(`${name}.flow`)) {
      continue;
    }

    try {
      const source = await fsPromises.readFile(inputPath, 'utf8');
      const flowDef = await translate.translateFlowToFlowDef(
        // `flow-api-translator` can't parse Windows line endings
        source.replace(/\r\n/g, '\n'),
        monorepoPackage.prettier
      );
      const tsDef = await translateFlowDefToTSDef(flowDef);

      const outputPath = path.join(
        outputDir,
        name.replace(/\.js(\.flow)?$/, '')
      );
      await fsPromises.writeFile(`${outputPath}.js.flow`, flowDef);
      await fsPromises.writeFile(`${outputPath}.d.ts`, tsDef);
    } catch (err) {
      console.log(`Failed to process file: ${inputPath}`);
      throw err;
    }
  }
}

async function translateFlowDefToTSDef(flowDef) {
  const tsDef = await translate.translateFlowDefToTSDef(
    flowDef
      // These global types only exist in Flow
      .replace(/Stringish/g, 'string')
      .replace(/\.\.\.ReactStrictDOMDataProps,/g, '')
      // `flow-api-translator` replaces these types with `any`
      .replace(/React\.PropsOf<([\w.]+)>/g, 'React.ElementConfig<typeof $1>')
      .replace(/React\.RefOf<([\w.]+)>/g, 'React.ElementRef<typeof $1>'),
    monorepoPackage.prettier
  );

  // `flow-api-translator` replaces types that it can't translate with `any`
  const unsupported = tsDef.match(/Unsupported feature: .*/);
  if (unsupported != null) {
    throw new Error(unsupported[0]);
  }
  return tsDef;
}

const args = yargs(process.argv)
  .option('inputDir', {
    alias: 'i',
    type: 'string'
  })
  .option('outputDir', {
    alias: 'o',
    type: 'string'
  }).argv;

const inputDir = path.join(process.cwd(), args.inputDir);
const outputDir = path.join(process.cwd(), args.outputDir);
generateTypes(inputDir, outputDir)
  .then(() => {
    console.log('Done generating type definition files');
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
