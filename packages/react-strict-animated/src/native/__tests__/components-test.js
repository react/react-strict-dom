/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { act, create } from 'react-test-renderer';
import { AnimatedDiv, AnimatedImg, AnimatedSpan } from '../components';

function render(element) {
  let root;
  act(() => {
    root = create(element);
  });
  return root.toJSON();
}

describe('react-strict-animated components', () => {
  test('"div" renders its children and animated style', () => {
    const json = render(
      <AnimatedDiv animatedStyle={{ opacity: 0.5 }}>
        <AnimatedImg />
      </AnimatedDiv>
    );
    expect(json.type).toBe('Animated.View');
    expect(json.props.style).toContainEqual({ opacity: 0.5 });
    expect(json.children).toHaveLength(1);
    expect(json.children[0].type).toBe('Animated.Image');
  });

  test('"span" renders its children and animated style', () => {
    const json = render(
      <AnimatedSpan animatedStyle={{ opacity: 0.5 }}>text</AnimatedSpan>
    );
    expect(json.type).toBe('Animated.Text');
    expect(json.props.style).toContainEqual({ opacity: 0.5 });
    expect(json.children).toEqual(['text']);
  });

  test('"animatedStyle" is optional', () => {
    expect(render(<AnimatedDiv />).type).toBe('Animated.View');
    expect(render(<AnimatedImg />).type).toBe('Animated.Image');
    expect(render(<AnimatedSpan />).type).toBe('Animated.Text');
  });
});
