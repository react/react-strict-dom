/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as React from 'react';
import { act, render } from '@testing-library/react';

import * as Animation from '../Animation';
import AnimatedValue from '../nodes/AnimatedValue';
import { AnimatedDiv } from '../components';
import mockAnimate from './helpers/mockAnimate';

const linear = (t: number) => t;

function advance(time: number) {
  act(() => {
    jest.advanceTimersByTime(time);
  });
}

function getLastKeyframes(animateMock) {
  return animateMock.mock.calls[animateMock.mock.calls.length - 1][0];
}

function getKeyframeAt(animateMock, offset) {
  return getLastKeyframes(animateMock).reduce((a, b) =>
    Math.abs(b.offset - offset) < Math.abs(a.offset - offset) ? b : a
  );
}

function getTranslation(transform: string): Array<number> {
  return (transform.match(/-?[\d.]+(?=px)/g) ?? []).map(Number);
}

describe('animated components (web)', () => {
  let animateMock;
  let restore;

  beforeEach(() => {
    jest.useFakeTimers();
    ({ animateMock, restore } = mockAnimate());
  });

  afterEach(() => {
    restore();
    jest.useRealTimers();
  });

  test('animates several values on one element', () => {
    const opacity = new AnimatedValue(0);
    const x = new AnimatedValue(0);
    const y = new AnimatedValue(0);
    const onEnd = jest.fn();
    render(
      <AnimatedDiv
        animatedStyle={{
          opacity,
          transform: [{ translateX: x }, { translateY: y }]
        }}
      />
    );
    act(() => {
      const config = { duration: 200, easing: linear };
      Animation.parallel([
        Animation.timing(opacity, { ...config, toValue: 1 }),
        Animation.timing(x, { ...config, toValue: 100 }),
        Animation.timing(y, { ...config, toValue: 50 })
      ]).start(onEnd);
    });

    expect(animateMock).toHaveBeenCalledTimes(1);
    expect(animateMock.mock.calls[0][1].duration).toBe(200);
    const start = getKeyframeAt(animateMock, 0);
    expect(start.opacity).toBe(0);
    expect(getTranslation(start.transform)).toEqual([0, 0]);
    const middle = getKeyframeAt(animateMock, 0.5);
    expect(middle.opacity).toBeCloseTo(middle.offset);
    const [middleX, middleY] = getTranslation(middle.transform);
    expect(middleX).toBeCloseTo(middle.offset * 100);
    expect(middleY).toBeCloseTo(middle.offset * 50);
    const end = getKeyframeAt(animateMock, 1);
    expect(end.opacity).toBe(1);
    expect(getTranslation(end.transform)).toEqual([100, 50]);

    advance(200);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledWith({ finished: true });
  });

  test('continues a running animation when another value starts', () => {
    const x = new AnimatedValue(0);
    const y = new AnimatedValue(0);
    render(
      <AnimatedDiv
        animatedStyle={{ transform: [{ translateX: x }, { translateY: y }] }}
      />
    );
    const config = { duration: 200, easing: linear, toValue: 100 };
    act(() => Animation.timing(x, config).start());
    advance(100);
    act(() => Animation.timing(y, config).start());

    const start = getKeyframeAt(animateMock, 0);
    expect(getTranslation(start.transform)[0]).toBeCloseTo(50);
    expect(getTranslation(start.transform)[1]).toBe(0);
    const middle = getKeyframeAt(animateMock, 0.5);
    expect(getTranslation(middle.transform)[0]).toBeCloseTo(100);
  });

  test('includes running animations when an element mounts', () => {
    const opacity = new AnimatedValue(0);
    Animation.timing(opacity, {
      duration: 200,
      easing: linear,
      toValue: 1
    }).start();
    advance(100);
    render(<AnimatedDiv animatedStyle={{ opacity }} />);
    expect(getKeyframeAt(animateMock, 0).opacity).toBeCloseTo(0.5);
  });

  test('stops at the current value', () => {
    const x = new AnimatedValue(0);
    const onEnd = jest.fn();
    const { container } = render(
      <AnimatedDiv animatedStyle={{ transform: [{ translateX: x }] }} />
    );
    const animation = Animation.timing(x, {
      delay: 100,
      duration: 200,
      easing: linear,
      toValue: 100
    });

    // During the delay
    act(() => animation.start(onEnd));
    advance(50);
    act(() => animation.stop());
    expect(x.__getValue()).toBe(0);
    expect(onEnd).toHaveBeenLastCalledWith({ finished: false });

    // During the animation
    act(() => animation.start(onEnd));
    advance(150);
    const { cancel } = animateMock.mock.results[1].value;
    expect(cancel).not.toHaveBeenCalled();
    act(() => animation.stop());
    expect(x.__getValue()).toBeCloseTo(25);
    expect(cancel).toHaveBeenCalled();
    expect(container.firstChild.getAttribute('style')).toContain(
      'translateX(25'
    );

    advance(1000);
    expect(onEnd).toHaveBeenCalledTimes(2);
  });

  test('resets to the initial value after finishing', () => {
    const x = new AnimatedValue(5);
    const animation = Animation.timing(x, { duration: 200, toValue: 100 });
    animation.start();
    advance(200);
    expect(x.__getValue()).toBe(100);
    animation.reset();
    expect(x.__getValue()).toBe(5);
  });
});
