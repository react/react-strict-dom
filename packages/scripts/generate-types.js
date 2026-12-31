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

const {
  findFlowModules,
  patchFlowModulePaths
} = require('./handle-flow-modules');

// Tests aren't part of the published types
const ignoredDirs = ['__tests__', 'flowtests'];

async function generateTypes(inputDir, outputDir, rootDir) {
  const rootPath = rootDir ?? path.resolve(inputDir, '../');
  const flowModules = await findFlowModules(inputDir, rootPath);

  await fsPromises.mkdir(outputDir, { recursive: true });
  let dirents = await fsPromises.readdir(inputDir, { withFileTypes: true });

  const jsFlowFiles = dirents
    .filter((dirent) => dirent.name.endsWith('.js.flow'))
    .map((dirent) => dirent.name.replace(/\.js\.flow$/, '.js'));

  const dTsFiles = dirents
    .filter((dirent) => dirent.name.endsWith('.d.ts'))
    .map((dirent) => dirent.name);

  dirents = dirents.filter((dirents) => !jsFlowFiles.includes(dirents.name));

  for (const dirent of dirents) {
    const inputFullPath = path.join(inputDir, dirent.name);
    const outputFullPath = path
      .join(outputDir, dirent.name)
      .replace(/\.js\.flow$/, '.js');
    if (dirent.isDirectory()) {
      if (!ignoredDirs.includes(dirent.name)) {
        await generateTypes(inputFullPath, outputFullPath, rootPath);
      }
    } else {
      // // dirent is a file
      if (dirent.name.endsWith('.d.ts')) {
        const fileContents = await fsPromises.readFile(inputFullPath, 'utf8');
        await fsPromises.writeFile(
          path.join(outputDir, dirent.name),
          fileContents
        );
      }

      if (dirent.name.endsWith('.js') || dirent.name.endsWith('.js.flow')) {
        try {
          let fileContents = await fsPromises.readFile(inputFullPath, 'utf8');
          const prettierConfig = monorepoPackage.prettier;
          if (prettierConfig == null) {
            throw new Error('prettier config not found');
          }
          fileContents = preprocessFileContents(fileContents);
          const outputFlowContents = await translate.translateFlowToFlowDef(
            // Workaround for making the script work on Windows
            fileContents.replace(/\r\n/g, '\n'),
            prettierConfig
          );

          const tsOutputName = dirent.name
            .replace(/\.js$/, '.d.ts')
            .replace(/\.js\.flow$/, '.d.ts');

          await fsPromises.writeFile(
            `${outputFullPath}.flow`,
            patchFlowModulePaths(
              outputFullPath,
              outputFlowContents,
              flowModules
            )
          );

          if (dTsFiles.includes(tsOutputName)) {
            continue;
          }

          const outputTSContents = await translate.translateFlowDefToTSDef(
            outputFlowContents
              .replace(/Stringish/g, 'string')
              .replace(/...ReactStrictDOMDataProps,/g, '')
              // `flow-api-translator` replaces these types with `any`
              .replace(
                /React\.PropsOf<([\w.]+)>/g,
                'React.ElementConfig<typeof $1>'
              )
              .replace(
                /React\.RefOf<([\w.]+)>/g,
                'React.ElementRef<typeof $1>'
              ),

            monorepoPackage.prettier
          );

          await fsPromises.writeFile(
            outputFullPath.replace(/\.js$/, '.d.ts'),
            postProcessTSOutput(outputTSContents)
          );
        } catch (err) {
          console.log(`Failed to process file: ${inputFullPath}`);
          throw err;
        }
      }
    }
  }
}

// Changes to files before they are processed by `flow-api-translator`
// to patch the bugs in the translator
function preprocessFileContents(inputCode) {
  // `flow-api-translator` doesn't handle Flow comments correctly
  while (inputCode.includes('/*::')) {
    const startIndex = inputCode.indexOf('/*::');
    const endIndex = inputCode.indexOf('*/', startIndex);

    const comment = inputCode.substring(startIndex, endIndex + 2);
    const replacement = comment.substring(4, comment.length - 2);

    inputCode = inputCode.replace(comment, replacement);
  }
  return inputCode;
}

function postProcessTSOutput(outputCode) {
  // `flow-api-translator` replaces types that it can't translate with `any`
  const unsupported = outputCode.match(/Unsupported feature: .*/);
  if (unsupported != null) {
    throw new Error(unsupported[0]);
  }
  return outputCode.replace(/<>/g, '');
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
