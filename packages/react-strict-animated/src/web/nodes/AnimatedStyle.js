/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { AnimatedStyleValue } from '../../shared/SharedAnimatedTypes';
import type { AnimatedNodeType } from '../types/AnimatedTypes';
import type { ValueAnimation } from './ValueAnimation';

import AnimatedNode from './AnimatedNode';
import AnimatedTransform from './AnimatedTransform';
import AnimatedWithChildren from './AnimatedWithChildren';
import { TIMESTEP_COEFFICIENT } from '../utils/constants';
import { getCurrentTime } from '../utils/getCurrentTime';

type ElementGetter = () => ?HTMLElement;
type Flusher = () => void;

type OutputAnimatedStyle = {
  opacity?: string,
  transform?: string
};

// The times to create keyframes for. None are needed while every animation is
// waiting for its delay.
function getKeyframeTimes(
  animations: Set<ValueAnimation>,
  currentTime: number,
  endTime: number
): Array<number> {
  const times = new Set([currentTime, endTime]);
  for (const animation of animations) {
    const startTime = Math.max(animation.startTime, currentTime);
    times.add(startTime);
    times.add(Math.max(animation.endTime, currentTime));
  }
  for (let time = currentTime; time < endTime; time += TIMESTEP_COEFFICIENT) {
    for (const animation of animations) {
      if (time > animation.startTime && time < animation.endTime) {
        times.add(time);
        break;
      }
    }
  }
  return Array.from(times).sort((a, b) => a - b);
}

export type ReadOnlyOutputAnimatedStyle = Readonly<OutputAnimatedStyle>;

export default class AnimatedStyleNode extends AnimatedNode<ReadOnlyOutputAnimatedStyle> {
  #style: Readonly<{
    ...Omit<AnimatedStyleValue<AnimatedNodeType>, 'transform'>,
    transform?: AnimatedTransform
  }>;
  #elementGetter: ElementGetter;
  #flush: Flusher;
  #webAnimation: Animation | null = null;

  constructor(
    style: AnimatedStyleValue<AnimatedNodeType>,
    elementGetter: ElementGetter,
    flusher: Flusher
  ) {
    super();
    this.#elementGetter = elementGetter;
    this.#flush = flusher;
    this.#style = {
      opacity: style.opacity,
      transform:
        style.transform != null
          ? new AnimatedTransform(style.transform)
          : undefined
    };
  }

  __getValue(): ReadOnlyOutputAnimatedStyle {
    const outputStyle: OutputAnimatedStyle = {};
    for (const key of Object.keys(this.#style)) {
      const value = this.#style[key];
      if (value instanceof AnimatedNode) {
        outputStyle[key] = value.__getValue();
      } else if (typeof value === 'number') {
        // TODO: currently works because we're only taking opacity into account
        // but will have to set units if we expand usage
        outputStyle[key] = `${value}`;
      } else if (typeof value === 'string') {
        outputStyle[key] = value;
      }
    }
    return outputStyle;
  }

  __attach(): void {
    for (const key of Object.keys(this.#style)) {
      const value = this.#style[key];
      if (value instanceof AnimatedWithChildren) {
        value.__addChild(this);
      }
    }
  }

  __detach(): void {
    for (const key of Object.keys(this.#style)) {
      const value = this.#style[key];
      if (value instanceof AnimatedWithChildren) {
        value.__removeChild(this);
      }
    }
  }

  flush() {
    this.#flush();
  }

  /**
   * Replaces the element's web animation with one that includes every running
   * animation that the style depends on. Separate web animations of the same
   * property would override each other.
   */
  updateWebAnimation(): void {
    this.cancelWebAnimation();

    const domElement = this.#elementGetter();
    if (domElement == null) {
      return;
    }

    const animations: Set<ValueAnimation> = new Set();
    const animatedNodes: Array<[string, AnimatedNodeType]> = [];
    for (const key of Object.keys(this.#style)) {
      const node = this.#style[key];
      if (node instanceof AnimatedNode) {
        const nodeAnimations: Set<ValueAnimation> = new Set();
        node.__collectAnimations(nodeAnimations);
        if (nodeAnimations.size > 0) {
          animatedNodes.push([key, node]);
          nodeAnimations.forEach((animation) => animations.add(animation));
        }
      }
    }

    const currentTime = getCurrentTime();
    let endTime = currentTime;
    animations.forEach((animation) => {
      endTime = Math.max(endTime, animation.endTime);
    });
    const duration = endTime - currentTime;
    if (duration === 0) {
      return;
    }

    const keyframes = getKeyframeTimes(animations, currentTime, endTime).map(
      (time) => {
        const keyframe: Keyframe = {
          offset: (time - currentTime) / duration
        };
        for (const [key, node] of animatedNodes) {
          keyframe[key] = node.__getValueAt(time);
        }
        return keyframe;
      }
    );
    this.#webAnimation = domElement.animate(keyframes, {
      duration,
      easing: 'linear'
    });
  }

  cancelWebAnimation(): void {
    this.#webAnimation?.cancel();
    this.#webAnimation = null;
  }
}
