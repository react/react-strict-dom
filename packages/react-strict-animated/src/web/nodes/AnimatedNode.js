/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { ValueAnimation } from './ValueAnimation';

export default class AnimatedNode<out TOutput> {
  __attach(): void {}
  __detach(): void {}
  // The value to render, i.e., once any running animations have finished
  __getValue(): TOutput {
    throw new Error('Method not implemented');
  }
  // The value at a time during any running animations
  __getValueAt(time: number): TOutput {
    return this.__getValue();
  }
  // Collects the running animations that this node depends on
  __collectAnimations(animations: Set<ValueAnimation>): void {}
}
