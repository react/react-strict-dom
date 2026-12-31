/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { CustomProperties } from '../../types/styles';

import * as React from 'react';
import { __customProperties } from '../css';

const defaultContext = __customProperties;
const ContextCustomProperties: React.Context<CustomProperties> =
  React.createContext(defaultContext);

if (__DEV__) {
  ContextCustomProperties.displayName = 'ContextCustomProperties';
}

export const ProvideCustomProperties: React.ComponentType<{
  readonly value: CustomProperties,
  readonly children?: React.Node
}> = ContextCustomProperties.Provider;

/**
 * Adds custom properties to the ones that are inherited. The inherited values
 * are the prototype, rather than being copied, so that variables are found even
 * if they are defined later, e.g., by a lazily-loaded module.
 */
export function extendCustomProperties(
  inheritedCustomProperties: CustomProperties,
  customProperties: CustomProperties
): CustomProperties {
  // $FlowExpectedError[unsafe-object-assign]
  return Object.assign(
    Object.create(inheritedCustomProperties),
    customProperties
  );
}

export function useCustomProperties(
  customPropertiesFromThemes: ?CustomProperties
): CustomProperties {
  const inheritedCustomProperties = React.useContext(ContextCustomProperties);
  if (customPropertiesFromThemes == null) {
    return inheritedCustomProperties;
  }
  return extendCustomProperties(
    inheritedCustomProperties,
    customPropertiesFromThemes
  );
}
