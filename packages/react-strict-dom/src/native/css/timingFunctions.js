/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import * as ReactNative from '../react-native';

import { warnMsg } from '../../shared/logUtils';

type EasingFunction = (value: number) => number;

// The CSS definitions. Easing.ease() in React Native is the same as 'ease-in'.
const curves: { readonly [key: string]: [number, number, number, number] } = {
  ease: [0.25, 0.1, 0.25, 1],
  'ease-in': [0.42, 0, 1, 1],
  'ease-in-out': [0.42, 0, 0.58, 1],
  'ease-out': [0, 0, 0.58, 1]
};

// The number of straight lines used to approximate a curve
const SAMPLES = 24;

// The time that a step takes, as a fraction of the time between 2 keyframes
const STEP = 0.00001;

export function isSteps(input: string): boolean {
  return input.startsWith('step');
}

export function getEasing(input: string): EasingFunction {
  if (input === 'linear') {
    return ReactNative.Easing.linear;
  }
  if (isSteps(input)) {
    const steps = getStepPoints(input).reverse();
    return (x) => (x < 1 ? (steps.find(([start]) => start <= x)?.[1] ?? 0) : 1);
  }
  const points = input.startsWith('cubic-bezier(')
    ? input.slice(13, -1).split(',').map(parseFloat)
    : curves[input];
  if (points == null && __DEV__) {
    warnMsg(`unsupported timing function "${input}". Using "ease".`);
  }
  const [x1, y1, x2, y2] = points ?? curves.ease;
  return ReactNative.Easing.bezier(x1, y1, x2, y2);
}

function getStepPoints(input: string): Array<[number, number]> {
  const [count, position = 'end'] =
    input === 'step-start'
      ? ['1', 'start']
      : input === 'step-end'
        ? ['1']
        : input
            .slice(6, -1)
            .split(',')
            .map((v) => v.trim());
  const steps = parseInt(count, 10);
  const jumpStart = /^(jump-)?(start|both)$/.test(position) ? 1 : 0;
  const jumpEnd = /^(jump-)?(end|both)$/.test(position) ? 1 : 0;
  const jumps = Math.max(1, steps - 1 + jumpStart + jumpEnd);
  const points: Array<[number, number]> = [];
  for (let i = 0; i < steps; i++) {
    const value = (i + jumpStart) / jumps;
    points.push([i / steps, value], [(i + 1) / steps - STEP, value]);
  }
  return points;
}

/**
 * Describes a timing function as a list of points that are joined by straight
 * lines. Values are kept between 0 and 1.
 */
export function getPoints(input: string): Array<[number, number]> {
  if (input === 'linear') {
    return [
      [0, 0],
      [1, 1]
    ];
  }
  if (isSteps(input)) {
    return getStepPoints(input);
  }
  const easing = getEasing(input);
  const points: Array<[number, number]> = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const value = easing(i / SAMPLES);
    points.push([i / SAMPLES, Math.min(1, Math.max(0, value))]);
  }
  return points;
}
