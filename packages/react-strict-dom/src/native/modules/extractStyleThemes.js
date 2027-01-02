/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { CustomProperties, Style, Styles } from '../../types/styles';

type FlatStyles = { style: { ...Style }, theme: ?{ ...CustomProperties } };

const emptyValue: [Style, ?CustomProperties] = [{}, null];

function addStyles(
  result: FlatStyles,
  // Flow can't describe a recursive array of styles and themes
  item: $FlowFixMe
): void {
  if (item === null || typeof item !== 'object') {
    return;
  }
  if (Array.isArray(item)) {
    for (let i = 0; i < item.length; i++) {
      addStyles(result, item[i]);
    }
  } else if (item.$$theme != null) {
    const theme: { ...CustomProperties } = result.theme ?? {};
    result.theme = theme;
    for (const key in item) {
      if (item[key] !== undefined) {
        theme[key] = item[key];
      }
    }
  } else {
    // $FlowExpectedError[unsafe-object-assign]
    Object.assign(result.style, item);
  }
}

export function extractStyleThemes(
  mixOfStyleAndTheme: ?Styles | Style | Array<Styles | Style>
): [Style, ?CustomProperties] {
  if (mixOfStyleAndTheme === null || typeof mixOfStyleAndTheme !== 'object') {
    return emptyValue;
  }
  const result: FlatStyles = { style: {}, theme: null };
  addStyles(result, mixOfStyleAndTheme);
  return [result.style, result.theme];
}
