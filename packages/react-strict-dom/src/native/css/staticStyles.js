/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

const staticStyles: WeakSet<interface {}> = new WeakSet();

/**
 * Styles and themes that are created once and never change. Anything that is
 * resolved from them can be cached.
 */
export function markStaticStyle(style: interface {}): void {
  staticStyles.add(style);
}

export function isStaticStyle(style: interface {}): boolean {
  return staticStyles.has(style);
}
