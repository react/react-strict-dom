/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type AnimatedNode from './AnimatedNode';
import type { EndCallback } from '../types/AnimatedTypes';
import type { AnimatedAnimation } from '../animations/Animation';

import AnimatedStyle from './AnimatedStyle';
import AnimatedWithChildren from './AnimatedWithChildren';
import { ValueAnimation } from './ValueAnimation';
import { getCurrentTime } from '../utils/getCurrentTime';

type RunningAnimation = Readonly<{
  animation: ValueAnimation,
  callback: ?EndCallback,
  timeoutID: ReturnType<typeof setTimeout>
}>;

function findAnimatedStyles(
  node: AnimatedNode<unknown>,
  animatedStyles: Set<AnimatedStyle>
) {
  if (node instanceof AnimatedStyle) {
    animatedStyles.add(node);
  } else if (node instanceof AnimatedWithChildren) {
    node
      .__getChildren()
      .forEach((child) => findAnimatedStyles(child, animatedStyles));
  }
}

function flush(rootNode: AnimatedValue) {
  const animatedStyles: Set<AnimatedStyle> = new Set();
  findAnimatedStyles(rootNode, animatedStyles);
  animatedStyles.forEach((aStyle) => aStyle.flush());
}

export default class AnimatedValue extends AnimatedWithChildren<number> {
  // While an animation is running this is the value that it ends with, as
  // that's what has to be rendered once the web animation finishes.
  #value: number;
  #startingValue: number;
  #running: RunningAnimation | null;

  constructor(startingValue: number) {
    super();
    this.#value = startingValue;
    this.#startingValue = startingValue;
    this.#running = null;
  }

  __getValue(): number {
    return this.#value;
  }

  __getValueAt(time: number): number {
    return this.#running?.animation.getValueAt(time) ?? this.#value;
  }

  __collectAnimations(animations: Set<ValueAnimation>): void {
    if (this.#running != null) {
      animations.add(this.#running.animation);
    }
  }

  /**
   * Directly set the value.  This will stop any animations running on the value
   * and update all the bound properties.
   */
  setValue(value: number): void {
    const running = this.#running;
    if (running != null) {
      clearTimeout(running.timeoutID);
      this.#running = null;
    }
    this.#value = value;
    flush(this);
    running?.callback?.({ finished: false });
  }

  stopAnimation() {
    if (this.#running != null) {
      this.setValue(this.__getValueAt(getCurrentTime()));
    }
  }

  resetAnimation() {
    this.setValue(this.#startingValue);
  }

  animate(animatedAnimation: AnimatedAnimation, callback?: EndCallback): void {
    this.stopAnimation();

    const currentTime = getCurrentTime();
    const animation = new ValueAnimation(
      currentTime,
      animatedAnimation.generate(this.#value)
    );
    const timeoutID = setTimeout(() => {
      this.#running = null;
      callback?.({ finished: true });
    }, animation.endTime - currentTime);

    this.#running = { animation, callback, timeoutID };
    this.#value = animation.getEndValue();
    flush(this);
  }
}
