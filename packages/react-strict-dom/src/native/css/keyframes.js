/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import { processStyle } from './processStyle';

type Keyframes = {
  readonly [key: string]: { readonly [k: string]: string | number }
};

type ProcessedKeyframe = Readonly<{
  offset: number,
  style: { readonly [key: string]: unknown },
  // The timing function until the next keyframe
  timingFunction: string | void
}>;

const registry: Map<string, ReadonlyArray<ProcessedKeyframe>> = new Map();

function parseOffset(selector: string): number {
  const value = selector.trim();
  return value === 'from' ? 0 : value === 'to' ? 1 : parseFloat(value) / 100;
}

function _keyframes(keyframes: Keyframes): string {
  const stops: Array<ProcessedKeyframe> = [];
  for (const selectors in keyframes) {
    const { animationTimingFunction, ...styles } = keyframes[selectors];
    const style = processStyle(styles);
    for (const selector of selectors.split(',')) {
      stops.push({
        offset: parseOffset(selector),
        style,
        timingFunction:
          animationTimingFunction != null
            ? String(animationTimingFunction).trim()
            : undefined
      });
    }
  }
  stops.sort((a, b) => a.offset - b.offset);
  const name = `keyframes-${registry.size + 1}`;
  registry.set(name, stops);
  return name;
}
export const keyframes: (keyframes: Keyframes) => string = _keyframes;

export function resolveKeyframes(
  name: string
): ReadonlyArray<ProcessedKeyframe> | void {
  return registry.get(name);
}
