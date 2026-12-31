/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { TimingAnimationConfig } from '../../shared/SharedAnimatedTypes';
import type { AnimatedAnimation, GenerateResult } from './Animation';

import { TIMESTEP_COEFFICIENT } from '../utils/constants';
import { easeInOut } from '../utils/easing';

export default class TimingAnimation implements AnimatedAnimation {
  #toValue: number;
  #duration: number;
  #delay: number;
  #easing: (t: number) => number;

  constructor(config: TimingAnimationConfig) {
    this.#toValue = config.toValue;
    this.#easing = config.easing ?? easeInOut;
    this.#duration = config.duration ?? 500;
    this.#delay = config.delay ?? 0;
  }

  generate(fromValue: number): GenerateResult {
    const numSteps = Math.round(this.#duration / TIMESTEP_COEFFICIENT);
    const values = [];
    for (let i = 0; i < numSteps; i++) {
      values.push(this.#getValue(fromValue, i / numSteps));
    }
    values.push(this.#getValue(fromValue, 1));

    return { delay: this.#delay, duration: this.#duration, values };
  }

  #getValue(fromValue: number, progress: number): number {
    return fromValue + this.#easing(progress) * (this.#toValue - fromValue);
  }
}
