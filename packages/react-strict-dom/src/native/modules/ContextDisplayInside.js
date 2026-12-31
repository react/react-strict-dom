/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import * as React from 'react';

type Value = 'flow' | 'flex';

// There is no value outside of React Strict DOM elements. The parent is a
// React Native element, which is usually a flex container. Only development
// errors need this, so production avoids an extra provider for outer elements.
const defaultContext = __DEV__ ? null : 'flow';
const ContextDisplayInside: React.Context<?Value> =
  React.createContext(defaultContext);

if (__DEV__) {
  ContextDisplayInside.displayName = 'ContextDisplayInside';
}

export const ProvideDisplayInside: React.ComponentType<{
  readonly value: Value,
  readonly children?: React.Node
}> = ContextDisplayInside.Provider;

export function useDisplayInside(): ?Value {
  const context = React.useContext(ContextDisplayInside);
  return context;
}
