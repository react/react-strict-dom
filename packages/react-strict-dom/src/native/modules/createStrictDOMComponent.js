/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CallbackRef } from '../../types/react';
import type {
  HostInstance,
  ReactNativeProps
} from '../../types/renderer.native';
import type { Style } from '../../types/styles';
import type { StrictProps as StrictPropsOriginal } from '../../types/StrictProps';
import type { DisplayInside, ElementContext } from './ContextElement';
import type { ElementStyleOptions } from './useStyleProps';

import * as React from 'react';
import * as ReactNative from '../react-native';

import {
  extendInheritedStyles,
  hasElementChildren,
  ProvideElementContext,
  useElementContext
} from './ContextElement';
import { TextString } from './TextString';
import { applyDisplayStyle } from './applyDisplayStyle';
import { errorMsg } from '../../shared/logUtils';
import { StyleAnimation } from './styleAnimation';
import { applyToggleButtonRole, useNativeProps } from './useNativeProps';
import { useStrictDOMElement } from './useStrictDOMElement';

type StrictProps = Readonly<{
  ...StrictPropsOriginal,
  children?: React.Node | ((nativeProps: ReactNativeProps) => React.Node)
}>;

// React Native only exposes the role of a View that is an accessibility
// element, but iOS then hides the View's descendants. These are the roles whose
// children are presentational in ARIA, so there is nothing to hide.
const accessibleRoles = new Set([
  'button',
  'checkbox',
  'img',
  'menuitemcheckbox',
  'menuitemradio',
  'meter',
  'option',
  'progressbar',
  'radio',
  'scrollbar',
  'separator',
  'slider',
  'switch',
  'tab'
]);

// Roles that can contain interactive elements (e.g., a button in a heading).
// They are only accessibility elements if they contain nothing but text.
const accessibleTextRoles = new Set([
  'heading',
  'link',
  'math',
  'menuitem',
  'spinbutton'
]);

const AnimatedPressable = ReactNative.Animated.createAnimatedComponent(
  ReactNative.Pressable
);

function getTextContent(children: React.Node): ?string {
  if (typeof children === 'string') {
    return children;
  }
  if (typeof children === 'number' || typeof children === 'bigint') {
    return String(children);
  }
  if (!Array.isArray(children)) {
    return null;
  }
  let textContent: ?string = null;
  for (const child of children) {
    if (
      typeof child === 'string' ||
      typeof child === 'number' ||
      typeof child === 'bigint'
    ) {
      textContent = (textContent ?? '') + String(child);
    } else if (child != null && typeof child !== 'boolean') {
      return null;
    }
  }
  return textContent;
}

function applyElementStyle(
  nativeProps: ReactNativeProps,
  displayInsideValue: ?DisplayInside
): DisplayInside {
  if (__DEV__) {
    const nativeStyle = nativeProps.style;
    // Error message if the element is not a flex child but tries to use flex.
    // This can't be known if the parent is a React Native element.
    if (displayInsideValue === 'flow') {
      ['flex', 'flexBasis', 'flexGrow', 'flexShrink'].forEach((styleProp) => {
        const value = nativeStyle[styleProp];
        if (value != null) {
          errorMsg(
            `"display:flex" is required on the parent for "${styleProp}" to have an effect.`
          );
        }
      });
    }
    if (displayInsideValue !== 'flex') {
      // Error message if the element is not a flex child but tries to use
      // zIndex without non-static position
      if (nativeStyle.zIndex != null && nativeStyle.position === 'static') {
        errorMsg(
          '"position:static" prevents "zIndex" from having an effect. Try setting "position" to something other than "static".'
        );
      }
    }
  }

  return applyDisplayStyle(nativeProps.style, displayInsideValue ?? 'flow');
}

const styleOptions: ElementStyleOptions = {
  applyElementStyle,
  provideInheritableStyle: true,
  withInheritedStyle: false,
  withTextStyle: false
};

// Plain (non-hook) helper so it can mutate the caller-owned `nativeProps`
// without a defensive copy (a hook may not mutate its own return value).
function applyViewProps(
  nativeProps: ReactNativeProps,
  tagName: string,
  isPressable: boolean,
  disabled: boolean,
  elementRef: ?CallbackRef<HostInstance>,
  { inheritedStyles }: ElementContext,
  inheritableStyle: ?Style
): void {
  // Tag-specific props

  if (tagName === 'button') {
    nativeProps.role ??= 'button';
  } else if (tagName === 'header') {
    nativeProps.role ??= 'header';
  } else if (tagName === 'li') {
    nativeProps.role ??= 'listitem';
  } else if (tagName === 'ol' || tagName === 'ul') {
    nativeProps.role ??= 'list';
  }

  const textContent = getTextContent(nativeProps.children);

  const { role } = nativeProps;
  if (
    role != null &&
    (accessibleRoles.has(role) ||
      (accessibleTextRoles.has(role) &&
        (nativeProps.children == null || textContent != null)))
  ) {
    nativeProps.accessible = true;
  }

  // Component-specific props

  if (isPressable && disabled) {
    nativeProps.disabled = true;
    nativeProps.focusable = false;
  }

  if (elementRef != null) {
    nativeProps.ref = elementRef;
  }

  // Workaround: React Native doesn't support raw text children of View
  // Sometimes we can auto-fix this
  if (textContent != null) {
    nativeProps.children = (
      <TextString
        children={textContent}
        inheritedStyles={extendInheritedStyles(
          inheritedStyles,
          inheritableStyle
        )}
      />
    );
  }
}

export function createStrictDOMComponent<T, P extends StrictProps>(
  tagName: string,
  defaultProps?: P
): component(ref?: React.RefSetter<T>, ...P) {
  component Component(ref: React.RefSetter<T>, ...props: P) {
    let NativeComponent:
      | typeof ReactNative.Pressable
      | typeof ReactNative.ViewNativeComponent
      | typeof ReactNative.Animated.View
      | typeof AnimatedPressable =
      tagName === 'button'
        ? ReactNative.Pressable
        : ReactNative.ViewNativeComponent;
    const context = useElementContext();
    const elementRef = useStrictDOMElement<T>(ref, {
      tagName,
      viewportScale: context.viewportScale
    });
    const hasTextAncestor = React.useContext(ReactNative.TextAncestorContext);

    /**
     * Resolve global HTML and style props
     */

    const {
      animation,
      customProperties,
      displayInside,
      nativeProps,
      inheritableStyle
    } = useNativeProps(defaultProps, props, context, styleOptions);

    if (
      nativeProps.onPress != null &&
      NativeComponent === ReactNative.ViewNativeComponent
    ) {
      NativeComponent = ReactNative.Pressable;
    }

    applyViewProps(
      nativeProps,
      tagName,
      NativeComponent === ReactNative.Pressable,
      props.disabled === true,
      elementRef,
      context,
      inheritableStyle
    );
    applyToggleButtonRole(nativeProps, props);

    // Use Animated components if necessary
    if (nativeProps.animated === true) {
      if (NativeComponent === ReactNative.ViewNativeComponent) {
        NativeComponent = ReactNative.Animated.View;
      }
      if (NativeComponent === ReactNative.Pressable) {
        NativeComponent = AnimatedPressable;
      }
    }

    /**
     * Construct tree
     */

    const provideContext = (node: React.Node) => (
      <ProvideElementContext
        children={node}
        customProperties={customProperties}
        displayInside={displayInside}
        inheritableStyle={inheritableStyle}
      />
    );

    // The context is provided within the native element, so that the element isn't
    // remounted if its children are added later
    const children = hasElementChildren(props.children)
      ? provideContext(nativeProps.children)
      : nativeProps.children;

    let element: React.Node =
      typeof props.children === 'function' ? (
        // $FlowFixMe[incompatible-use] - Flow thinks React.Node could be a function.
        provideContext(props.children(nativeProps))
      ) : (
        // $FlowFixMe[incompatible-type]
        <NativeComponent {...nativeProps} children={children} />
      );

    if (animation != null) {
      element = <StyleAnimation {...animation}>{element}</StyleAnimation>;
    }

    // Enable W3C layout support
    if (props['data-layoutconformance'] === 'strict') {
      element = (
        <ReactNative.LayoutConformance children={element} mode="strict" />
      );
    }

    if (hasTextAncestor) {
      return (
        <ReactNative.TextAncestorContext.Provider value={false}>
          {element}
        </ReactNative.TextAncestorContext.Provider>
      );
    }

    return element;
  }

  // eslint-disable-next-line no-unreachable
  Component.displayName = `html.${tagName}`;
  return Component;
}
