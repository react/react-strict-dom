/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as ReactNative from '../react-native';

import { parseTimeValue } from './parseTimeValue';

const NUMBERS = /[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/gi;

const ZERO_PROPERTIES =
  /^(border.*(Radius|Width)|flexGrow|letterSpacing|margin.*|min(Height|Width)|padding.*|.*[gG]ap)$/;

const INITIAL_VALUES: { readonly [key: string]: string | number } = {
  backgroundColor: 'transparent',
  flexShrink: 0,
  opacity: 1
};

const INITIAL_TRANSFORMS: { readonly [key: string]: string | number } = {
  rotate: '0deg',
  rotateX: '0deg',
  rotateY: '0deg',
  rotateZ: '0deg',
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
  skewX: '0deg',
  skewY: '0deg'
};

/**
 * The value of a property that isn't in the styles of an element
 */
export function getInitialValue(
  property: string,
  value: $FlowFixMe
): $FlowFixMe {
  if (property === 'transform') {
    return value.map((transform: { readonly [key: string]: unknown }) => {
      const name = Object.keys(transform)[0];
      const isPercentage = String(transform[name]).endsWith('%');
      return { [name]: INITIAL_TRANSFORMS[name] ?? (isPercentage ? '0%' : 0) };
    });
  }
  return (
    INITIAL_VALUES[property] ??
    (typeof value === 'number' && ZERO_PROPERTIES.test(property) ? 0 : null)
  );
}

/**
 * React Native interpolates 'transparent' as if it was black. Browsers only
 * change the opacity of the other color.
 */
function normalizeColors(
  values: ReadonlyArray<$FlowFixMe>
): ?ReadonlyArray<$FlowFixMe> {
  if (
    values.some((v) => typeof v !== 'string' || /^(inherit|unset)$/.test(v))
  ) {
    return null;
  }
  const colors = new Set(values.filter((value) => value !== 'transparent'));
  if (colors.size !== 1 || !values.includes('transparent')) {
    return values;
  }
  const color = ReactNative.processColor([...colors][0]);
  if (typeof color !== 'number') {
    return values;
  }
  const [red, green, blue] = [16, 8, 0].map((shift) => (color >> shift) & 255);
  return values.map((value) =>
    value === 'transparent' ? `rgba(${red}, ${green}, ${blue}, 0)` : value
  );
}

/**
 * React Native throws an error if it can't interpolate between the values
 */
function normalizeValues(
  values: ReadonlyArray<$FlowFixMe>
): ?ReadonlyArray<$FlowFixMe> {
  if (values.every((value) => typeof value === 'number')) {
    return values;
  }
  // The unit is optional for zero, e.g., '0' and '100%'
  const unit = values.some((value) => /^-?[\d.]+%$/.test(value)) ? '%' : '';
  const strings = values.map((value) =>
    value === 0 ? `0${unit}` : String(value)
  );
  // React Native would replace the whole value with the color
  if (strings.some((value) => /#|(rgb|hsl|hwb)a?\(/i.test(value))) {
    return null;
  }
  const patterns = strings.map((value) => value.replace(NUMBERS, '#'));
  return patterns.every((v) => v === patterns[0] && v.includes('#'))
    ? strings
    : null;
}

/**
 * Finds values of a property that React Native can interpolate, or null
 */
export function normalizeProperty(
  property: string,
  values: ReadonlyArray<$FlowFixMe>
): ?ReadonlyArray<$FlowFixMe> {
  if (property !== 'transform') {
    return /color$/i.test(property)
      ? normalizeColors(values)
      : normalizeValues(values);
  }
  const names = values[0].map((t: $FlowFixMe) => Object.keys(t)[0]);
  const matches = values.every(
    (transforms) =>
      transforms.length === names.length &&
      transforms.every((t: $FlowFixMe, i: number) => t[names[i]] != null)
  );
  if (!matches || names.includes('matrix')) {
    return null;
  }
  const columns = names.map((name: string, i: number) =>
    normalizeValues(values.map((transforms) => transforms[i][name]))
  );
  return columns.includes(null)
    ? null
    : values.map((_, i) =>
        names.map((name: string, j: number) => ({ [name]: columns[j][i] }))
      );
}

/**
 * The values of a comma-separated list
 */
export function list(value: unknown, initial: string): Array<string> {
  // Don't split the arguments of functions, e.g., 'cubic-bezier(0, 0, 1, 1)'
  return value == null
    ? [initial]
    : String(value)
        .split(/,(?![^(]*\))/)
        .map((v) => v.trim());
}

/**
 * The milliseconds of a time value
 */
export function time(value: string): number {
  // Lone time values are already parsed by css.create()
  return /s$/i.test(value) ? parseTimeValue(value) : parseFloat(value) || 0;
}
