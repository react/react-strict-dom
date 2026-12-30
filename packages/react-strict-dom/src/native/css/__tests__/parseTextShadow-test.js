/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { parseTextShadow } from '../parseTextShadow';

function shadow(width, height, radius, color = null) {
  return {
    textShadowColor: color,
    textShadowOffset: { height, width },
    textShadowRadius: radius
  };
}

describe('parseTextShadow', () => {
  test.each([
    ['1px 2px 3px red', shadow(1, 2, 3, 'red')],
    ['0 0 3px red', shadow(0, 0, 3, 'red')],
    // negative lengths
    ['1px -2px', shadow(1, -2)],
    ['-1px -2px 3px red', shadow(-1, -2, 3, 'red')],
    // decimal lengths
    ['1px 1px 2.5px', shadow(1, 1, 2.5)],
    ['-0.5px .5px 1.5px red', shadow(-0.5, 0.5, 1.5, 'red')],
    // color before the lengths
    ['red 1px 2px 3px', shadow(1, 2, 3, 'red')],
    [
      'rgba(0, 0, 0, 0.5) 1px 2px',
      shadow(1, 2, undefined, 'rgba(0, 0, 0, 0.5)')
    ],
    // repeated whitespace
    ['1px  2px \n 3px   red', shadow(1, 2, 3, 'red')]
  ])('%j', (value, expected) => {
    expect(parseTextShadow(value)).toEqual(expected);
  });
});
