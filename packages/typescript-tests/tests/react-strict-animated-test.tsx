/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css } from 'react-strict-dom';
import { Animation, animated } from 'react-strict-animated';
import type {
  AnimatedValue,
  CompositeAnimation,
  InterpolationConfig
} from 'react-strict-animated';

const styles = css.create({ root: { color: 'red' } });

const config: InterpolationConfig<string> = {
  inputRange: [0, 1],
  outputRange: ['0deg', '360deg']
};

export function Component() {
  const value: AnimatedValue = Animation.useValue(0);
  const animation: CompositeAnimation = Animation.sequence([
    Animation.timing(value, { duration: 100, toValue: 1 }),
    Animation.spring(value, { toValue: 0 })
  ]);

  return (
    <animated.div
      animatedStyle={{
        opacity: value,
        transform: [{ rotate: Animation.interpolate(value, config) }]
      }}
      onClick={() => animation.start()}
      ref={React.useRef<HTMLDivElement>(null)}
      role="button"
      style={styles.root}
    >
      <animated.span>text</animated.span>
      <animated.img alt="" src="" />
    </animated.div>
  );
}

// @ts-expect-error - invalid role
export const invalidRole = <animated.div role="invalid" />;

// @ts-expect-error - unsupported prop
export const invalidProp = <animated.div className="invalid" />;

// @ts-expect-error - unsupported animated style
export const invalidStyle = <animated.div animatedStyle={{ color: 'red' }} />;

export const invalidRef = (
  // @ts-expect-error - a ref for a different element
  <animated.img ref={React.useRef<HTMLInputElement>(null)} />
);
