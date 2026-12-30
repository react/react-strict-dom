/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { StyleEnvironment } from '../../types/renderer.native';

import { warnMsg } from '../../shared/logUtils';

type CSSLengthUnitType = 'em' | 'px' | 'rem' | 'vh' | 'vmax' | 'vmin' | 'vw';

const CSS_LENGTH_UNITS: ReadonlyArray<CSSLengthUnitType> = [
  'em',
  'px',
  'rem',
  'vh',
  'vmax',
  'vmin',
  'vw'
];

const LENGTH_REGEX = new RegExp(
  `^(-?[0-9]*[.]?[0-9]+)(${CSS_LENGTH_UNITS.join('|')})$`
);

type ResolvePixelValueOptions = Readonly<{
  getEnvironment: () => StyleEnvironment,
  inheritedFontSize: ?number,
  isFontScaled: boolean,
  viewportScale: number
}>;

const noFontScale = { fontScale: 1 };

const memoizedValues = new Map<string, CSSLengthUnitValue | null>();

// TODO: this only works on simple values
export class CSSLengthUnitValue {
  static parse(input: string): CSSLengthUnitValue | null {
    const memoizedValue = memoizedValues.get(input);
    if (memoizedValue !== undefined) {
      return memoizedValue;
    }

    const match = input.match(LENGTH_REGEX);
    if (match == null) {
      memoizedValues.set(input, null);
      return null;
    }

    const value = match[1];
    const rawUnit = match[2];
    const unit = CSS_LENGTH_UNITS.find((u) => u === rawUnit);
    if (unit == null) {
      memoizedValues.set(input, null);
      return null;
    }

    const parsedFloat: number = parseFloat(value);
    const cssLengthUnitValue = new CSSLengthUnitValue(parsedFloat, unit);
    memoizedValues.set(input, cssLengthUnitValue);
    return cssLengthUnitValue;
  }

  value: number;
  unit: CSSLengthUnitType;

  constructor(value: number, unit: CSSLengthUnitType) {
    this.value = value;
    this.unit = unit;
  }

  resolvePixelValue(options: ResolvePixelValueOptions): number {
    const {
      getEnvironment,
      inheritedFontSize,
      isFontScaled,
      viewportScale = 1
    } = options;
    const unit = this.unit;
    const value = this.value;
    const valuePercent = value / 100;
    switch (unit) {
      case 'em': {
        const { fontScale = 1 } = isFontScaled ? getEnvironment() : noFontScale;
        const fontSize = inheritedFontSize ?? 16 * viewportScale;
        return fontScale * fontSize * value;
      }
      case 'px': {
        return value * viewportScale;
      }
      case 'rem': {
        const { fontScale = 1 } = isFontScaled ? getEnvironment() : noFontScale;
        return fontScale * 16 * value * viewportScale;
      }
      case 'vh': {
        const { viewportHeight } = getEnvironment();
        return viewportHeight * valuePercent;
      }
      case 'vmin': {
        const { viewportHeight, viewportWidth } = getEnvironment();
        return Math.min(viewportWidth, viewportHeight) * valuePercent;
      }
      case 'vmax': {
        const { viewportHeight, viewportWidth } = getEnvironment();
        return Math.max(viewportWidth, viewportHeight) * valuePercent;
      }
      case 'vw': {
        const { viewportWidth } = getEnvironment();
        return viewportWidth * valuePercent;
      }
      default: {
        if (__DEV__) {
          warnMsg(`unsupported unit of "${unit}"`);
        }
        return 0;
      }
    }
  }
}
