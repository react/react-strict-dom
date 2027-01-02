/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

/**
 * Returns the same result each time that a function is called with the same two
 * objects. The result is kept for as long as both objects are.
 */
export function memoizePair<A extends interface {}, B extends interface {}, R>(
  fn: (a: A, b: B) => R
): (a: A, b: B) => R {
  const cache: WeakMap<A, WeakMap<B, R>> = new WeakMap();
  return (a, b) => {
    let results = cache.get(a);
    if (results == null) {
      results = new WeakMap<B, R>();
      cache.set(a, results);
    }
    let result = results.get(b);
    if (result === undefined) {
      result = fn(a, b);
      results.set(b, result);
    }
    return result;
  };
}
