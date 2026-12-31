/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

export type GenerateResult = Readonly<{
  delay: number,
  duration: number,
  // The values at evenly spaced times over the duration
  values: ReadonlyArray<number>
}>;

export interface AnimatedAnimation {
  generate(fromValue: number): GenerateResult;
}
