/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as ReactNative from '../react-native';

import { errorMsg } from '../../shared/logUtils';

const absoluteURL = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Opens a URL in the app that the device uses for it (e.g., the browser).
 */
export async function openLink(href: string): Promise<void> {
  // There is no document for other URLs to be relative to. React Native would
  // try to open them as files on iOS.
  if (!absoluteURL.test(href)) {
    if (__DEV__) {
      errorMsg(
        `<a> can't open "${href}" because relative URLs are not supported in React Native. Use "onClick" to handle it, and call "event.preventDefault()".`
      );
    }
    return;
  }
  try {
    await ReactNative.Linking.openURL(href);
  } catch (error) {
    if (__DEV__) {
      errorMsg(`<a> failed to open "${href}". ${error.message}`);
    }
  }
}
