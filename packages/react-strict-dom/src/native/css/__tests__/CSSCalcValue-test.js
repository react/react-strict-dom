/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { CSSCalcValue } from '../CSSCalcValue';

describe('CSSCalcValue', () => {
  test.each([
    // Operators
    ['calc(10px + 5px)', '15px'],
    ['calc(10px - 5px)', '5px'],
    ['calc(2 * 1rem)', '2rem'],
    ['calc(1rem*2)', '2rem'],
    ['calc(10px / 4)', '2.5px'],
    ['calc(10px/4)', '2.5px'],
    ['calc(-1 * 8px)', '-8px'],
    ['calc( 1px + 2px )', '3px'],
    // Precedence and nesting
    ['calc(2px + 3px * 4)', '14px'],
    ['calc((2px + 3px) * 4)', '20px'],
    ['calc((2px + 6px / 2))', '5px'],
    ['calc(10px - 2px - 3px)', '5px'],
    ['calc(100px / 2 / 5)', '10px'],
    ['calc(calc(1px + 2px) * calc(1 + 1))', '6px'],
    // Units
    ['calc(100% / 4)', '25%'],
    ['calc(1 + 2 * 3)', '7'],
    ['calc(1.5em + .5EM)', '2em'],
    ['calc(1e2px + 1px)', '101px'],
    ['calc(200ms * 2)', '400ms'],
    ['calc(0% + 10px)', '10px'],
    ['calc(10px - 10px)', '0px'],
    ['calc(0.1px + 0.2px - 0.3px)', '0px'],
    // Longer values
    ['0 calc(2px * 2) 4px red', '0 4px 4px red'],
    ['rotate(calc(45deg * 2)) scale(calc(1 / 2))', 'rotate(90deg) scale(0.5)'],
    [
      'translateX(calc(-50% + 8px)) scale(2)',
      'translateX(-50%) translateX(8px) scale(2)'
    ]
  ])('simplifies "%s"', (input, expected) => {
    expect(CSSCalcValue.parse(input)).toBe(expected);
  });

  test.each([
    // Invalid
    'calc()',
    'calc(1px + 2)',
    'calc(1px * 2px)',
    'calc(2 / 1px)',
    'calc(1px / 0)',
    'calc(1px+2px)',
    'calc(1px -2px)',
    'calc(1px 2px)',
    'calc(1px +)',
    'calc(1px + 2px',
    'calc(auto + 2px)',
    // Unsupported
    'calc(100% - 20px)',
    'calc(1px + min(1px, 2px))',
    '0 calc(1px + 1em) red'
  ])('rejects "%s"', (input) => {
    expect(CSSCalcValue.parse(input)).toBe(null);
  });

  test('resolves mixed units', () => {
    const options = {
      fontScale: 2,
      inheritedFontSize: 10,
      viewportHeight: 600,
      viewportScale: 1,
      viewportWidth: 400
    };
    const resolve = (input) =>
      CSSCalcValue.parse(input).resolvePixelValue(options);
    expect(resolve('calc(100vh - 64px)')).toBe(536);
    expect(resolve('calc((100vw - 2rem) / 2)')).toBe(168);
    expect(resolve('calc(1em + 1px)')).toBe(21);
  });
});
