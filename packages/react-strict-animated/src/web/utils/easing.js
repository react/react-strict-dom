/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

// Equivalent to `cubic-bezier(0.42, 0, 1, 1)`
function ease(x: number): number {
  let lower = 0;
  let upper = 1;
  let t = x;
  // Find the point on the curve at "x", which always increases with "t"
  for (let i = 0; i < 20; i++) {
    const s = 1 - t;
    const currentX = 3 * s * s * t * 0.42 + 3 * s * t * t + t * t * t;
    if (currentX < x) {
      lower = t;
    } else {
      upper = t;
    }
    t = (lower + upper) / 2;
  }
  return t * t * (3 - 2 * t);
}

/**
 * The default easing of `Animated.timing` in React Native:
 * `Easing.inOut(Easing.ease)`
 */
export function easeInOut(t: number): number {
  return t < 0.5 ? ease(t * 2) / 2 : 1 - ease((1 - t) * 2) / 2;
}
