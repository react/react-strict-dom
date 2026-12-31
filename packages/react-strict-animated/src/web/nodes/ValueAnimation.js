/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { GenerateResult } from '../animations/Animation';

/**
 * A running animation of an AnimatedValue
 */
export class ValueAnimation {
  readonly startTime: number;
  readonly endTime: number;
  #values: ReadonlyArray<number>;

  constructor(currentTime: number, result: GenerateResult) {
    this.startTime = currentTime + result.delay;
    this.endTime = this.startTime + result.duration;
    this.#values = result.values;
  }

  getEndValue(): number {
    return this.#values[this.#values.length - 1];
  }

  getValueAt(time: number): number {
    const values = this.#values;
    if (time >= this.endTime) {
      return this.getEndValue();
    }
    if (time <= this.startTime) {
      return values[0];
    }
    const position =
      ((time - this.startTime) / (this.endTime - this.startTime)) *
      (values.length - 1);
    const index = Math.floor(position);
    const value = values[index];
    const nextValue = values[index + 1] ?? value;
    return value + (nextValue - value) * (position - index);
  }
}
