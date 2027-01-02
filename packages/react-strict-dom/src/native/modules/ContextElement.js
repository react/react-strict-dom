/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CustomProperties, Style } from '../../types/styles';

import * as React from 'react';
import { __customProperties } from '../css';
import { memoizePair } from './memoizePair';
import { shallowEqual } from './shallowEqual';

export type DisplayInside = 'flow' | 'flex';

/**
 * What an element inherits from its ancestors. Most elements need all of these
 * values, so they are in one context.
 */
export type ElementContext = Readonly<{
  customProperties: CustomProperties,
  displayInside: ?DisplayInside,
  // These are always computed React Native values. The 'em' unit polyfill relies
  // on the font size being a number.
  inheritedStyles: Style,
  viewportScale: number
}>;

type ProviderProps = Readonly<{
  children: React.Node,
  // The values that are different for descendants
  customProperties?: ?CustomProperties,
  displayInside?: ?DisplayInside,
  inheritableStyle?: ?Style,
  viewportScale?: number
}>;

const defaultContext: ElementContext = {
  customProperties: __customProperties,
  // There is no value outside of React Strict DOM elements. The parent is a
  // React Native element, which is usually a flex container. Only development
  // errors need to know this.
  displayInside: __DEV__ ? null : 'flow',
  inheritedStyles: {},
  viewportScale: 1
};

const ContextElement: React.Context<ElementContext> =
  React.createContext(defaultContext);

if (__DEV__) {
  ContextElement.displayName = 'ContextElement';
}

export function useElementContext(): ElementContext {
  return React.useContext(ContextElement);
}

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

/**
 * The same, for a theme that never changes. Elements with the same theme share
 * the result.
 */
export const extendCustomPropertiesWithTheme: (
  inheritedCustomProperties: CustomProperties,
  theme: CustomProperties
) => CustomProperties = memoizePair(extendCustomProperties);

// Elements with the same styles share the result, so that their descendants can
// share the styles that they inherit
const mergeInheritedStyles = memoizePair(
  (inheritedStyles: Style, inheritableStyle: Style): Style => {
    const result: { ...Style } = {};
    // $FlowExpectedError[unsafe-object-assign]
    Object.assign(result, inheritedStyles, inheritableStyle);
    return result;
  }
);

export function extendInheritedStyles(
  inheritedStyles: Style,
  inheritableStyle: ?Style
): Style {
  return inheritableStyle != null
    ? mergeInheritedStyles(inheritedStyles, inheritableStyle)
    : inheritedStyles;
}

function isEqualContext(a: ElementContext, b: ElementContext): boolean {
  return (
    a.displayInside === b.displayInside &&
    a.viewportScale === b.viewportScale &&
    shallowEqual(a.inheritedStyles, b.inheritedStyles) &&
    shallowEqual(a.customProperties, b.customProperties) &&
    Object.getPrototypeOf(a.customProperties) ===
      Object.getPrototypeOf(b.customProperties)
  );
}

/**
 * Elements always render this around their children, even if nothing is different
 * for descendants. Adding or removing it would remount the children.
 */
export function ProvideElementContext(props: ProviderProps): React.Node {
  const inheritedContext = useElementContext();
  const nextContext: ElementContext = {
    customProperties:
      props.customProperties ?? inheritedContext.customProperties,
    displayInside: props.displayInside ?? inheritedContext.displayInside,
    inheritedStyles: extendInheritedStyles(
      inheritedContext.inheritedStyles,
      props.inheritableStyle
    ),
    viewportScale: props.viewportScale ?? inheritedContext.viewportScale
  };

  // Descendants only need to render again if a value has changed
  const [context, setContext] = React.useState(nextContext);
  if (!isEqualContext(context, nextContext)) {
    setContext(nextContext);
  }

  return <ContextElement.Provider children={props.children} value={context} />;
}

/**
 * True if there could be elements that need the context of their parent
 */
export function hasElementChildren(children: unknown): boolean {
  return Array.isArray(children)
    ? children.some((child) => child != null && typeof child === 'object')
    : children != null && typeof children === 'object';
}
