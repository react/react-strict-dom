/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { ResolvePixelValueOptions } from './CSSLengthUnitValue';

import { CSSLengthUnitValue } from './CSSLengthUnitValue';

// calc() can only multiply and divide by plain numbers, so every expression is
// equal to a sum with one term for each unit, e.g., {vh: 100, px: -64}. The
// unit of a plain number is ''.
type Sum = { [unit: string]: number };

type Cursor = { input: string, index: number };

const CALC = 'calc(';
const RE_NUMBER = /\s*([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)(%|[a-z]+)?/iy;
const RE_OPEN = /\s*(?:calc)?\(/iy;
const RE_CLOSE = /\s*\)/y;
const RE_PRODUCT_OPERATOR = /\s*([*/])/y;
// The whitespace is required
const RE_SUM_OPERATOR = /\s+([+-])\s+/y;

function match(cursor: Cursor, regex: RegExp): RegExp$matchResult | null {
  regex.lastIndex = cursor.index;
  const result = regex.exec(cursor.input);
  if (result != null) {
    cursor.index = regex.lastIndex;
  }
  return result;
}

function isNumber(sum: Sum): boolean {
  return Object.hasOwn(sum, '');
}

function scale(sum: Sum, factor: number): Sum {
  const result: Sum = {};
  for (const unit in sum) {
    result[unit] = sum[unit] * factor;
  }
  return result;
}

function parseOperand(cursor: Cursor): Sum | null {
  if (match(cursor, RE_OPEN) != null) {
    const sum = parseSum(cursor);
    return match(cursor, RE_CLOSE) != null ? sum : null;
  }
  const number = match(cursor, RE_NUMBER);
  if (number == null) {
    return null;
  }
  return { [(number[2] ?? '').toLowerCase()]: parseFloat(number[1]) };
}

function parseProduct(cursor: Cursor): Sum | null {
  let left = parseOperand(cursor);
  while (left != null) {
    const operator = match(cursor, RE_PRODUCT_OPERATOR)?.[1];
    if (operator == null) {
      break;
    }
    const right = parseOperand(cursor);
    if (right == null) {
      return null;
    }
    if (operator === '/') {
      left =
        isNumber(right) && right[''] !== 0 ? scale(left, 1 / right['']) : null;
    } else if (isNumber(right)) {
      left = scale(left, right['']);
    } else {
      left = isNumber(left) ? scale(right, left['']) : null;
    }
  }
  return left;
}

function parseSum(cursor: Cursor): Sum | null {
  const left = parseProduct(cursor);
  if (left == null) {
    return null;
  }
  let operator = match(cursor, RE_SUM_OPERATOR)?.[1];
  while (operator != null) {
    const right = parseProduct(cursor);
    // Numbers can't be added to anything else
    if (right == null || isNumber(left) !== isNumber(right)) {
      return null;
    }
    const sign = operator === '-' ? -1 : 1;
    for (const unit in right) {
      left[unit] = (left[unit] ?? 0) + sign * right[unit];
    }
    operator = match(cursor, RE_SUM_OPERATOR)?.[1];
  }
  return left;
}

/**
 * The terms of the sum as CSS values. Terms that add nothing are removed.
 */
function getTerms(sum: Sum): Array<string> {
  const units = Object.keys(sum);
  const terms = [];
  for (const unit of units) {
    // Round to avoid values like "5e-17px"
    const value = Number(sum[unit].toFixed(6));
    if (value !== 0) {
      terms.push(`${value}${unit}`);
    }
  }
  return terms.length > 0 ? terms : [`0${units[0]}`];
}

const memoizedValues = new Map<string, CSSCalcValue | string | null>();

/**
 * A calc() that mixes units, and so can't be resolved until render
 */
export class CSSCalcValue {
  /**
   * Replace each calc() in a value.
   * Returns null if the value is invalid or can't be supported.
   */
  static parse(input: string): CSSCalcValue | string | null {
    let value = memoizedValues.get(input);
    if (value === undefined) {
      value = CSSCalcValue._parse(input);
      memoizedValues.set(input, value);
    }
    return value;
  }

  static _parse(input: string): CSSCalcValue | string | null {
    let output = '';
    let start = 0;
    let index;
    while ((index = input.indexOf(CALC, start)) !== -1) {
      const cursor = { input, index };
      const sum = parseOperand(cursor);
      if (sum == null) {
        return null;
      }
      output += input.slice(start, index);
      start = cursor.index;

      const terms = getTerms(sum);
      if (terms.length === 1) {
        output += terms[0];
        continue;
      }

      // "translateX(calc(-50% + 8px))" is "translateX(-50%) translateX(8px)"
      const translate = output.match(/translate[XY]\($/);
      if (translate != null && terms.every((term) => /(%|px)$/.test(term))) {
        output += terms.join(`) ${translate[0]}`);
        continue;
      }

      const lengths = terms.map((term) => CSSLengthUnitValue.parse(term));
      if (index === 0 && start === input.length && !lengths.includes(null)) {
        return new CSSCalcValue(lengths.filter(Boolean));
      }
      return null;
    }
    return output + input.slice(start);
  }

  lengths: ReadonlyArray<CSSLengthUnitValue>;

  constructor(lengths: ReadonlyArray<CSSLengthUnitValue>) {
    this.lengths = lengths;
  }

  resolvePixelValue(options: ResolvePixelValueOptions): number {
    let result = 0;
    for (const length of this.lengths) {
      result += length.resolvePixelValue(options);
    }
    return result;
  }
}
