/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { ReactNativeStyle } from '../../types/renderer.native';

/**
 * Polyfills the default layout of "display:flex" and "display:block".
 * Returns the display type that the box provides to its children.
 * Note: this mutates the input.
 */
export function applyDisplayStyle(
  style: ReactNativeStyle,
  displayInsideValue: 'flow' | 'flex'
): 'flow' | 'flex' {
  // Polyfill for default of "display:block"
  // which implies "displayInside:flow"
  let nextDisplayInsideValue: 'flow' | 'flex' = 'flow';
  const displayValue = style.display;

  if (displayValue === 'flex') {
    nextDisplayInsideValue = 'flex';
    style.alignContent ??= 'stretch';
    style.alignItems ??= 'stretch';
    style.flexBasis ??= 'auto';
    style.flexDirection ??= 'row';
    style.flexShrink ??= 1;
    style.flexWrap ??= 'nowrap';
    style.justifyContent ??= 'flex-start';
  } else if (displayValue === 'block' && displayInsideValue === 'flow') {
    // Force the block emulation styles
    nextDisplayInsideValue = 'flow';
    style.alignItems = 'stretch';
    style.display = 'flex';
    style.flexBasis = 'auto';
    style.flexDirection = 'column';
    style.flexShrink = 0;
    style.flexWrap = 'nowrap';
    style.justifyContent = 'flex-start';
  }

  if (displayInsideValue === 'flex') {
    // flex child should not shrink by default
    style.flexShrink ??= 1;
  }

  return nextDisplayInsideValue;
}
