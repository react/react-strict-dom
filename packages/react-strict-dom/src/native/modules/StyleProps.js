/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { ReactNativeProps } from '../../types/renderer.native';
import type { CustomProperties, Style, Styles } from '../../types/styles';

import * as React from 'react';
import * as css from '../css';

import { applyDisplayStyle } from './applyDisplayStyle';
import { applyInheritedStyles } from './useStyleProps';
import { extractStyleThemes } from './extractStyleThemes';
import {
  ProvideCustomProperties,
  useCustomProperties
} from './ContextCustomProperties';
import { ProvideDisplayInside } from './ContextDisplayInside';
import {
  ProvideInheritedStyles,
  useInheritedStyles
} from './ContextInheritedStyles';
import { useStyleEnvironment } from './useStyleEnvironment';
import { useViewportScale } from './ContextViewportScale';

type Props = Readonly<{
  children: (nativeProps: $FlowFixMe) => React.Node,
  nativeProps: ReactNativeProps,
  styleProps: Readonly<{ [string]: ?Styles }>
}>;

const CONTENT_CONTAINER_STYLE = 'contentContainerStyle';

/**
 * Resolves the additional styles of a native component, and adds them to its
 * props. This is rendered within the contexts provided by the element, so each
 * style is resolved as if it belonged to a child of the element.
 */
export component StyleProps(...props: Props) {
  const { children, nativeProps, styleProps } = props;

  const environment = useStyleEnvironment();
  const { scale: viewportScale } = useViewportScale();
  const inheritedStyles = useInheritedStyles();
  const inheritedCustomProperties = useCustomProperties(null);
  // The inherited styles are already computed React Native values
  const {
    color: inheritedColor,
    colorScheme: inheritedColorScheme,
    fontSize: inheritedFontSize,
    transitionProperty: inheritedTransitionProperty
  } = inheritedStyles as $FlowFixMe;

  const resolve = (
    name: string,
    value: ?Styles
  ): {
    customProperties: CustomProperties,
    displayInside: 'flow' | 'flex',
    inheritableStyle: ?Style,
    style: ReactNativeProps['style']
  } => {
    const [flatStyle, theme] = extractStyleThemes(value);
    const customProperties =
      theme != null
        ? { ...inheritedCustomProperties, ...theme }
        : inheritedCustomProperties;

    const resolvedProps = css.props.call(
      {
        ...environment,
        customProperties,
        elementColorScheme: inheritedColorScheme,
        inheritedColor,
        inheritedFontSize:
          typeof inheritedFontSize === 'number' ? inheritedFontSize : undefined,
        inheritedTransitionProperty,
        initialColor: inheritedColor,
        viewportScale
      },
      flatStyle
    );

    // Transitions are not supported
    delete resolvedProps.style.transitionDelay;
    delete resolvedProps.style.transitionDuration;
    delete resolvedProps.style.transitionProperty;
    delete resolvedProps.style.transitionTimingFunction;

    // Only inherit the styles that ask for it
    const inheritableStyle = applyInheritedStyles(
      resolvedProps,
      inheritedStyles,
      {
        provideInheritableStyle: true,
        withInheritedStyle: false,
        withTextStyle: true
      }
    );
    const { style } = resolvedProps;
    if (name === CONTENT_CONTAINER_STYLE) {
      // If the content could shrink to fit the scroll view, it wouldn't scroll
      style.flexShrink ??= 0;
    }
    const displayInside = applyDisplayStyle(style, 'flow');

    return { customProperties, displayInside, inheritableStyle, style };
  };

  const nextNativeProps: $FlowFixMe = { ...nativeProps };
  let content = null;

  for (const name in styleProps) {
    const value = styleProps[name];
    const resolved = resolve(name, value);
    if (value != null) {
      nextNativeProps[name] = resolved.style;
    }
    if (name === CONTENT_CONTAINER_STYLE) {
      content = resolved;
    }
  }

  const element = children(nextNativeProps);

  // Scroll views render their children in a container with this style. Always
  // provide its context, so that changing the style doesn't remount children.
  if (content != null) {
    return (
      <ProvideCustomProperties value={content.customProperties}>
        <ProvideDisplayInside value={content.displayInside}>
          <ProvideInheritedStyles
            children={element}
            value={content.inheritableStyle as $FlowFixMe}
          />
        </ProvideDisplayInside>
      </ProvideCustomProperties>
    );
  }

  return element;
}
