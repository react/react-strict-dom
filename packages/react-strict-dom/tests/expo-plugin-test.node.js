/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

const { execFileSync } = require('child_process');
const withReactStrictDOM = require('../app.plugin.js');

// The native project files that Expo passes to config plugins
function readTemplateFile(path) {
  const template = require.resolve('expo/template.tgz');
  return execFileSync('tar', ['-xzOf', template, `package/${path}`], {
    encoding: 'utf8'
  });
}

async function applyPlugin(platform, modName, contents) {
  const { mods } = withReactStrictDOM({ name: 'test', slug: 'test' });
  const config = await mods[platform][modName]({
    modRequest: {},
    modResults: { contents }
  });
  return config.modResults.contents;
}

function getAddedLines(before, after) {
  const lines = before.split('\n');
  return after
    .split('\n')
    .filter((line) => !lines.includes(line) && !line.startsWith('//'));
}

describe('expo config plugin', () => {
  test('turns on pointer events on Android', async () => {
    const before = readTemplateFile(
      'android/app/src/main/java/com/helloworld/MainApplication.kt'
    );
    const after = await applyPlugin('android', 'mainApplication', before);
    const setting =
      'com.facebook.react.config.ReactFeatureFlags.dispatchPointerEvents = true';
    expect(getAddedLines(before, after)).toEqual([`    ${setting}`]);
    // Must be set before React Native starts
    expect(after.indexOf(setting)).toBeGreaterThan(
      after.indexOf('super.onCreate()')
    );
    expect(after.indexOf(setting)).toBeLessThan(
      after.indexOf('loadReactNative(this)')
    );
    expect(await applyPlugin('android', 'mainApplication', after)).toBe(after);
  });

  test('turns on pointer events on iOS', async () => {
    const before = readTemplateFile('ios/HelloWorld/AppDelegate.swift');
    const after = await applyPlugin('ios', 'appDelegate', before);
    const setting = 'RCTSetDispatchW3CPointerEvents(true)';
    expect(getAddedLines(before, after)).toEqual([`    ${setting}`]);
    // Must be set before React Native starts
    expect(after.indexOf(setting)).toBeGreaterThan(
      after.indexOf('didFinishLaunchingWithOptions')
    );
    expect(after.indexOf(setting)).toBeLessThan(
      after.indexOf('ExpoReactNativeFactory(delegate: delegate)')
    );
    expect(await applyPlugin('ios', 'appDelegate', after)).toBe(after);
  });
});
