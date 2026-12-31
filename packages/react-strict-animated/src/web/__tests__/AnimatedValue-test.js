/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import AnimatedStyle from '../nodes/AnimatedStyle';
import AnimatedValue from '../nodes/AnimatedValue';

describe('AnimatedValue (web)', () => {
  test('flushes styles when the value changes', () => {
    const animated = new AnimatedValue(0);
    const flush = jest.fn();
    const element = document.createElement('div');

    const style = new AnimatedStyle(
      { opacity: animated, transform: [{ translateX: animated }] },
      () => element,
      flush
    );

    style.__attach();

    expect(style.__getValue()).toEqual({
      opacity: 0,
      transform: 'translateX(0px)'
    });

    animated.setValue(0.5);

    expect(flush).toHaveBeenCalledTimes(1);
    expect(style.__getValue()).toEqual({
      opacity: 0.5,
      transform: 'translateX(0.5px)'
    });
  });
});
