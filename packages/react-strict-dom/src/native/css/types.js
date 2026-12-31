/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

type Value = string | number | { readonly [condition: string]: Value };

type TypeFunction = (value: Value) => Value;

const identity: TypeFunction = (value) => value;

// Numbers are converted to the same units as StyleX on web
const withUnit = (toUnit: (value: number) => string): TypeFunction => {
  const convert: TypeFunction = (value) => {
    if (typeof value === 'number') {
      return toUnit(value);
    }
    if (value != null && typeof value === 'object') {
      const result: { [condition: string]: Value } = {};
      for (const key in value) {
        result[key] = convert(value[key]);
      }
      return result;
    }
    return value;
  };
  return convert;
};

const length: TypeFunction = withUnit((value) => `${value}px`);
const percentage: TypeFunction = withUnit((value) => `${value * 100}%`);

export const types = {
  angle: identity,
  color: identity,
  image: identity,
  integer: identity,
  length,
  lengthPercentage: length,
  number: identity,
  percentage,
  resolution: identity,
  time: identity,
  transformFunction: identity,
  transformList: identity,
  url: identity
};
