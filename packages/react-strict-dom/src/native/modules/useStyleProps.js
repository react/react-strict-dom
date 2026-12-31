/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CustomProperties, Style } from '../../types/styles';
import type {
  ReactNativeProps,
  ReactNativeStyle,
  ReactNativeStyleValue
} from '../../types/renderer.native';

import type { StyleAnimationProps } from './styleAnimation';

import * as css from '../css';

import { useInheritedStyles } from './ContextInheritedStyles';
import {
  applyStyleAnimation,
  getAnimatedProperties,
  isPaused
} from './styleAnimation';
import { usePseudoStates } from './usePseudoStates';
import { useStyleEnvironment } from './useStyleEnvironment';
import {
  getTransitionProperties,
  hasTransition,
  useMotionState,
  useStyleTransition
} from './useStyleTransition';
import { useViewportScale } from './ContextViewportScale';

const inheritedProperties: ReadonlyArray<string> = [
  'color',
  'cursor',
  'fontFamily',
  'fontSize',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'letterSpacing',
  'lineHeight',
  'textAlign',
  'textDecorationColor',
  'textDecorationLine',
  'textDecorationStyle',
  'textIndent',
  'textTransform',
  'whiteSpace',
  'writingDirection'
];

const interpolatedTextProperties = new Set<string>([
  'color',
  'fontSize',
  'letterSpacing',
  'lineHeight',
  'textDecorationColor',
  'textIndent'
]);

type EventHandlerName =
  | 'onBlur'
  | 'onFocus'
  | 'onMouseEnter'
  | 'onMouseLeave'
  | 'onPointerCancel'
  | 'onPointerDown'
  | 'onPointerEnter'
  | 'onPointerLeave'
  | 'onPointerUp';

const eventHandlerNames: ReadonlyArray<EventHandlerName> = [
  'onBlur',
  'onFocus',
  'onMouseEnter',
  'onMouseLeave',
  'onPointerCancel',
  'onPointerDown',
  'onPointerEnter',
  'onPointerLeave',
  'onPointerUp'
];

type InheritedStyleOptions = Readonly<{
  // The names of properties with transitions or animations
  animatedProperties?: ?ReadonlyArray<string>,
  // The color scheme that descendants inherit
  colorScheme?: ?ReactNativeStyleValue,
  provideInheritableStyle: boolean,
  withTextStyle: boolean,
  withInheritedStyle: boolean
}>;

type StyleOptions = {
  customProperties: ?CustomProperties,
  provideInheritableStyle: boolean,
  withTextStyle: boolean,
  withInheritedStyle: boolean,
  writingDirection?: ?('auto' | 'ltr' | 'rtl')
};

const emptyObject = {};

/**
 * Unitless lineHeight acts as a fontSize multiplier. It is only fully resolved
 * at the point at which an element is being styled, so that inherited values
 * remain correct rather than being prematurely resolved to pixel values.
 * Note: this mutates the input.
 */
function resolveUnitlessLineHeight(style: ReactNativeStyle): ReactNativeStyle {
  if (typeof style?.lineHeight === 'string') {
    const fontSize = typeof style?.fontSize === 'number' ? style.fontSize : 16;
    style.lineHeight = parseFloat(style.lineHeight) * fontSize;
  }
  return style;
}

/**
 * Produces the relevant React Native props to implement the given styles, and any
 * inheritable text styles that may be required.
 */
export function useStyleProps(
  flatStyle: Style,
  options: StyleOptions
): {
  animation: ?StyleAnimationProps,
  nativeProps: ReactNativeProps,
  inheritableStyle: ?Style
} {
  const {
    customProperties,
    provideInheritableStyle,
    withTextStyle,
    withInheritedStyle,
    writingDirection: dir
  } = options;

  const {
    colorScheme,
    fontScale,
    prefersReducedMotion,
    viewportHeight,
    viewportWidth
  } = useStyleEnvironment();
  const { scale: viewportScale } = useViewportScale();
  const inheritedStyles = useInheritedStyles();
  // The inherited styles are already computed React Native values
  const {
    color: inheritedColor,
    colorScheme: inheritedColorScheme,
    transitionProperty: inheritedTransitionProperty
  } = inheritedStyles as $FlowFixMe;
  const { active, focus, hover, handlers } = usePseudoStates(flatStyle);

  // Get the computed style props
  const styleOptions = {
    active,
    colorScheme,
    customProperties: customProperties ?? emptyObject,
    elementColorScheme: inheritedColorScheme,
    focus,
    fontScale,
    hover,
    inheritedColor,
    inheritedFontSize:
      typeof inheritedStyles.fontSize === 'number'
        ? inheritedStyles.fontSize
        : undefined,
    inheritedTransitionProperty,
    // Text inputs only inherit color if their styles ask for it
    initialColor:
      withTextStyle && !withInheritedStyle ? undefined : inheritedColor,
    prefersReducedMotion,
    viewportHeight,
    viewportScale,
    viewportWidth
  };
  // $FlowFixMe[invalid-this-arg] - the style environment is passed as 'this'.
  const styleProps = css.props.call(styleOptions, flatStyle);
  // React Native doesn't support this style. It is only used by light-dark().
  const { colorScheme: elementColorScheme } = styleProps.style;
  delete styleProps.style.colorScheme;

  if (handlers != null) {
    for (const handler of eventHandlerNames) {
      const handlerValue = handlers[handler];
      if (handlerValue != null) {
        styleProps[handler] = handlerValue;
      }
    }
  }

  // Polyfill 'dir'
  if (dir != null) {
    if (dir !== 'auto' && styleProps.style.direction == null) {
      styleProps.style.direction = dir;
    }
    styleProps.style.writingDirection = dir;
  }

  // Polyfill CSS transitions
  const { animationName, animationPlayState } = styleProps.style;
  const transitionProperties = getTransitionProperties(styleProps.style);
  // Inherited values that are animated by an ancestor
  const inheritsAnimation =
    inheritedTransitionProperty != null &&
    (withTextStyle ||
      Object.values(styleProps.style).some(
        (value) =>
          value != null && typeof value === 'object' && !Array.isArray(value)
      ));
  const [motionState, setMotionState] = useMotionState(styleProps.style);
  let styleWithAnimations = useStyleTransition(
    styleProps.style,
    motionState,
    setMotionState,
    inheritsAnimation
  );

  // Polyfill CSS animations
  let animation = null;
  if (animationName != null || motionState.animation != null) {
    const { color, fontSize } = styleProps.style;
    styleWithAnimations = applyStyleAnimation(
      styleProps.style,
      styleWithAnimations,
      motionState.animation,
      setMotionState,
      {
        inheritsAnimation,
        resolveKeyframe: (keyframe) => {
          // $FlowFixMe[invalid-this-arg] - the style environment is passed as 'this'.
          const { style } = css.props.call(
            {
              ...styleOptions,
              elementColorScheme: (elementColorScheme ??
                inheritedColorScheme) as $FlowFixMe,
              // The styles that 'currentcolor' and 'em' refer to
              inheritedFontSize:
                keyframe.fontSize == null && typeof fontSize === 'number'
                  ? fontSize
                  : styleOptions.inheritedFontSize,
              initialColor: color ?? styleOptions.initialColor
            },
            // Don't log an error for styles that need a flex container
            { display: 'flex' },
            keyframe
          );
          delete style.colorScheme;
          delete style.display;
          return style;
        }
      }
    );
    animation = {
      isPaused: isPaused(animationPlayState),
      setMotionState,
      state: motionState.animation
    };
  }
  if (styleProps.style !== styleWithAnimations) {
    // This is an internal prop used to track components that need Animated renderers
    styleProps.animated = true;
    styleProps.style = styleWithAnimations;
  }

  const inheritableStyle = applyInheritedStyles(styleProps, inheritedStyles, {
    animatedProperties:
      animationName != null
        ? [
            ...(transitionProperties ?? []),
            ...getAnimatedProperties(animationName)
          ]
        : transitionProperties,
    colorScheme: elementColorScheme,
    provideInheritableStyle,
    withInheritedStyle,
    withTextStyle
  });

  return {
    animation,
    nativeProps: styleProps,
    inheritableStyle
  };
}

/**
 * Merges the inherited styles into the style of `styleProps`, and returns the
 * styles that children inherit.
 */
export function applyInheritedStyles(
  styleProps: ReactNativeProps,
  inheritedStyles: Style,
  options: InheritedStyleOptions
): ?Style {
  const {
    animatedProperties,
    colorScheme,
    provideInheritableStyle,
    withInheritedStyle,
    withTextStyle
  } = options;

  // These values are already computed
  const {
    color: inheritedColor,
    cursor: inheritedCursor,
    fontFamily: inheritedFontFamily,
    fontSize: inheritedFontSize,
    fontStyle: inheritedFontStyle,
    fontVariant: inheritedFontVariant,
    fontWeight: inheritedFontWeight,
    letterSpacing: inheritedLetterSpacing,
    lineHeight: inheritedLineHeight,
    textAlign: inheritedTextAlign,
    textDecorationColor: inheritedTextDecorationColor,
    textDecorationLine: inheritedTextDecorationLine,
    textDecorationStyle: inheritedTextDecorationStyle,
    textIndent: inheritedTextIndent,
    textTransform: inheritedTextTransform,
    transitionProperty: inheritedTransitionProperty,
    whiteSpace: inheritedWhiteSpace,
    writingDirection: inheritedWritingDirection
  } = inheritedStyles;

  // Create inherited values lookup for performance
  const inheritedValues: Readonly<{ [key: string]: ?ReactNativeStyleValue }> = {
    color: inheritedColor,
    cursor: inheritedCursor,
    fontFamily: inheritedFontFamily,
    fontSize: inheritedFontSize,
    fontStyle: inheritedFontStyle,
    fontVariant: inheritedFontVariant,
    fontWeight: inheritedFontWeight,
    letterSpacing: inheritedLetterSpacing,
    lineHeight: inheritedLineHeight,
    textAlign: inheritedTextAlign,
    textDecorationColor: inheritedTextDecorationColor,
    textDecorationLine: inheritedTextDecorationLine,
    textDecorationStyle: inheritedTextDecorationStyle,
    textIndent: inheritedTextIndent,
    textTransform: inheritedTextTransform,
    whiteSpace: inheritedWhiteSpace,
    writingDirection: inheritedWritingDirection
  };

  const inheritableStyle: ReactNativeStyle = {};
  const viewStyle: ReactNativeStyle = {};
  let hasInheritableStyle = false;

  for (const key of inheritedProperties) {
    const value = styleProps.style[key];
    const inheritedValue = inheritedValues[key];

    let val = value;
    if (
      (withInheritedStyle && value == null) ||
      value === 'inherit' ||
      value === 'unset'
    ) {
      val = inheritedValue;
      if (val != null && inheritedTransitionProperty != null && withTextStyle) {
        styleProps.animated = true;
      }
    }
    if (val != null) {
      hasInheritableStyle = true;
      inheritableStyle[key] = val;
      styleProps.style[key] = val;
    } else if (value != null) {
      // There is nothing to inherit, and React Native doesn't support 'inherit'
      delete styleProps.style[key];
    }
  }

  // Copy non-inherited properties to viewStyle
  if (hasInheritableStyle) {
    for (const key in styleProps.style) {
      if (!Object.hasOwn(inheritedValues, key)) {
        viewStyle[key] = styleProps.style[key];
      }
    }
    if (withTextStyle === true) {
      const textStyle =
        provideInheritableStyle === true
          ? { ...inheritableStyle }
          : inheritableStyle;
      // $FlowExpectedError[unsafe-object-assign]
      Object.assign(viewStyle, resolveUnitlessLineHeight(textStyle));
    }
    styleProps.style = viewStyle;
    // Tell descendants to use Animated renderers before the transition starts.
    // Switching during a press would remount them and lose the 'pointerup' event.
    if (
      animatedProperties != null &&
      Object.keys(inheritableStyle).some(
        (property) =>
          interpolatedTextProperties.has(property) &&
          hasTransition(animatedProperties, property)
      )
    ) {
      inheritableStyle.transitionProperty = animatedProperties.join(', ');
    }
  }

  if (colorScheme != null && provideInheritableStyle === true) {
    hasInheritableStyle = true;
    inheritableStyle.colorScheme = colorScheme;
  }

  return hasInheritableStyle && provideInheritableStyle === true
    ? // Cast the owned, mutable RN-style object to StyleX's read-only `Style`
      // type expected by the inherited-style subsystem.
      (inheritableStyle as $FlowFixMe)
    : null;
}
