/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { CSSUnparsedValue } from './CSSUnparsedValue';

// https://drafts.csswg.org/css-color-5/#light-dark
export class CSSLightDarkValue {
  _light: CSSUnparsedValue;
  _dark: CSSUnparsedValue;

  constructor(light: CSSUnparsedValue, dark: CSSUnparsedValue) {
    this._light = light;
    this._dark = dark;
  }

  get light(): CSSUnparsedValue {
    return this._light;
  }

  get dark(): CSSUnparsedValue {
    return this._dark;
  }

  toString(): string {
    return `light-dark(${this._light.toString()}, ${this._dark.toString()})`;
  }
}
