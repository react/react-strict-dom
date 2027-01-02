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

import type { DisplayInside, ElementContext } from './ContextElement';
import type { InteractionHandlers } from './pseudoStates';
import type { StyleAnimationProps } from './styleAnimation';
import type { ElementState } from './useElementState';
import type { StyleEntry } from './styleCache';

import * as css from '../css';

import {
  applyStyleAnimation,
  getAnimatedProperties,
  isPaused
} from './styleAnimation';
import { ACTIVE, FOCUS, HOVER, getInteractionHandlers } from './pseudoStates';
import {
  applyStyleTransition,
  getTransitionProperties,
  hasTransition
} from './styleTransition';
import { setInitialStyle, useElementState } from './useElementState';
import { getEnvironment } from './useStyleEnvironment';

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

const inheritedPropertySet: ReadonlySet<string> = new Set(inheritedProperties);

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

/**
 * How a type of element uses its styles. These must be constants, because the
 * result of resolving a style is cached for each of them.
 */
export type ElementStyleOptions = Readonly<{
  // Changes the style of the native component, and returns the display type that
  // it provides to its children
  applyElementStyle?: (
    nativeProps: ReactNativeProps,
    displayInside: ?DisplayInside
  ) => DisplayInside,
  provideInheritableStyle: boolean,
  withInheritedStyle: boolean,
  withTextStyle: boolean
}>;

type StyleOptions = Readonly<{
  customProperties: CustomProperties,
  isHidden: boolean,
  writingDirection?: ?('auto' | 'ltr' | 'rtl')
}>;

// The styles of an element before its transitions and animations are applied
type ResolvedStyle = Readonly<{
  colorScheme: ?ReactNativeStyleValue,
  nativeProps: ReactNativeProps
}>;

type ElementStyle = Readonly<{
  displayInside: DisplayInside,
  inheritableStyle: ?Style,
  nativeProps: ReactNativeProps
}>;

export type StyleResult = {
  // Only set if the element has no transitions or animations
  elementStyle: ?ElementStyle,
  readonly resolvedStyle: ResolvedStyle
};

// Other values that change the result of resolving a style. The first bits are
// for the pseudo-states.
const DISPLAY_FLEX = 16;
const DISPLAY_UNKNOWN = 32;
const HIDDEN = 64;
const DIR_AUTO = 128;
const DIR_LTR = 256;
const DIR_RTL = 512;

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
 * The values that styles are resolved with
 */
function getResolveOptions(
  { inheritedStyles, viewportScale }: ElementContext,
  pseudoStates: number,
  { withInheritedStyle, withTextStyle }: ElementStyleOptions,
  customProperties: CustomProperties
) {
  // The inherited styles are already computed React Native values
  const { color, colorScheme, fontSize, transitionProperty } =
    inheritedStyles as $FlowFixMe;
  const environment = getEnvironment();
  return {
    active: (pseudoStates & ACTIVE) !== 0,
    colorScheme: environment.colorScheme,
    customProperties,
    elementColorScheme: colorScheme,
    focus: (pseudoStates & FOCUS) !== 0,
    fontScale: environment.fontScale,
    hover: (pseudoStates & HOVER) !== 0,
    inheritedColor: color,
    inheritedFontSize: typeof fontSize === 'number' ? fontSize : undefined,
    inheritedTransitionProperty: transitionProperty,
    // Text inputs only inherit color if their styles ask for it
    initialColor: withTextStyle && !withInheritedStyle ? undefined : color,
    prefersReducedMotion: environment.prefersReducedMotion,
    viewportHeight: environment.viewportHeight,
    viewportScale,
    viewportWidth: environment.viewportWidth
  };
}

function resolveStyle(
  style: Style,
  resolveOptions: ReturnType<typeof getResolveOptions>,
  dir: ?('auto' | 'ltr' | 'rtl')
): ResolvedStyle {
  // $FlowFixMe[invalid-this-arg] - the style environment is passed as 'this'.
  const nativeProps = css.props.call(resolveOptions, style);
  const nativeStyle = nativeProps.style;
  // React Native doesn't support this style. It is only used by light-dark().
  const { colorScheme } = nativeStyle;
  delete nativeStyle.colorScheme;

  // Polyfill 'dir'
  if (dir != null) {
    if (dir !== 'auto' && nativeStyle.direction == null) {
      nativeStyle.direction = dir;
    }
    nativeStyle.writingDirection = dir;
  }
  return { colorScheme, nativeProps };
}

function applyEventHandlers(
  nativeProps: ReactNativeProps,
  handlers: InteractionHandlers
): void {
  for (const handler of eventHandlerNames) {
    const handlerValue = handlers[handler];
    if (handlerValue != null) {
      nativeProps[handler] = handlerValue;
    }
  }
}

/**
 * Produces the relevant React Native props to implement the given styles, and any
 * inheritable text styles that may be required.
 */
export function useStyleProps(
  entry: StyleEntry<StyleResult>,
  context: ElementContext,
  elementOptions: ElementStyleOptions,
  options: StyleOptions
): {
  animation: ?StyleAnimationProps,
  displayInside: DisplayInside,
  nativeProps: ReactNativeProps,
  inheritableStyle: ?Style,
  state: ElementState
} {
  const { withInheritedStyle, withTextStyle } = elementOptions;
  const { customProperties, isHidden, writingDirection: dir } = options;

  const [state, setState, environment] = useElementState(entry.usesEnvironment);
  const pseudoStates =
    ((state.pseudoStates & HOVER) !== 0
      ? state.pseudoStates | HOVER
      : state.pseudoStates) & entry.pseudoStates;
  const { displayInside, inheritedStyles, viewportScale } = context;
  const inheritedTransitionProperty = inheritedStyles.transitionProperty;

  const getOptions = () =>
    getResolveOptions(context, pseudoStates, elementOptions, customProperties);

  let result: ?StyleResult = null;
  if (entry.isStatic) {
    const inputs = {
      customProperties: entry.usesParent ? customProperties : null,
      environment,
      flags:
        pseudoStates |
        (displayInside === 'flex' ? DISPLAY_FLEX : 0) |
        (displayInside == null ? DISPLAY_UNKNOWN : 0) |
        (isHidden ? HIDDEN : 0) |
        (dir === 'auto' ? DIR_AUTO : 0) |
        (dir === 'ltr' ? DIR_LTR : 0) |
        (dir === 'rtl' ? DIR_RTL : 0),
      inheritedStyles:
        entry.usesParent || withInheritedStyle ? inheritedStyles : null,
      options: elementOptions,
      viewportScale
    };
    result = entry.getResult(inputs);
    if (result == null) {
      result = {
        elementStyle: null,
        resolvedStyle: resolveStyle(entry.style, getOptions(), dir)
      };
      entry.setResult(inputs, result);
    }
  }
  const { colorScheme: elementColorScheme, nativeProps: resolvedProps } =
    result != null
      ? result.resolvedStyle
      : resolveStyle(entry.style, getOptions(), dir);
  const resolvedStyle = resolvedProps.style;

  // Polyfill CSS transitions
  const { animationName, animationPlayState } = resolvedStyle;
  const transitionProperties = getTransitionProperties(resolvedStyle);
  // Inherited values that are animated by an ancestor
  const inheritsAnimation =
    inheritedTransitionProperty != null &&
    (withTextStyle ||
      Object.values(resolvedStyle).some(
        (value) =>
          value != null && typeof value === 'object' && !Array.isArray(value)
      ));
  setInitialStyle(state, resolvedStyle);
  let styleWithAnimations = applyStyleTransition(
    resolvedStyle,
    state,
    setState,
    inheritsAnimation
  );

  // Polyfill CSS animations
  let animation = null;
  if (animationName != null || state.animation != null) {
    const { color, fontSize } = resolvedStyle;
    const resolveOptions = getOptions();
    styleWithAnimations = applyStyleAnimation(
      resolvedStyle,
      styleWithAnimations,
      state.animation,
      setState,
      {
        inheritsAnimation,
        resolveKeyframe: (keyframe) => {
          // $FlowFixMe[invalid-this-arg] - the style environment is passed as 'this'.
          const { style } = css.props.call(
            {
              ...resolveOptions,
              elementColorScheme: (elementColorScheme ??
                resolveOptions.elementColorScheme) as $FlowFixMe,
              // The styles that 'currentcolor' and 'em' refer to
              inheritedFontSize:
                keyframe.fontSize == null && typeof fontSize === 'number'
                  ? fontSize
                  : resolveOptions.inheritedFontSize,
              initialColor: color ?? resolveOptions.initialColor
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
      setElementState: setState,
      state: state.animation
    };
  }

  const resolveElementStyle = (): ElementStyle => {
    const nativeProps: ReactNativeProps =
      result != null ? { ...resolvedProps } : resolvedProps;
    if (styleWithAnimations !== resolvedStyle) {
      // This is an internal prop used to track components that need Animated renderers
      nativeProps.animated = true;
      nativeProps.style = styleWithAnimations;
    } else if (result != null) {
      // The resolved style can be shared with other elements
      nativeProps.style = { ...resolvedStyle };
    }

    const inheritableStyle = applyInheritedStyles(
      nativeProps,
      inheritedStyles,
      {
        animatedProperties:
          animationName != null
            ? [
                ...(transitionProperties ?? []),
                ...getAnimatedProperties(animationName)
              ]
            : transitionProperties,
        colorScheme: elementColorScheme,
        provideInheritableStyle: elementOptions.provideInheritableStyle,
        withInheritedStyle,
        withTextStyle
      }
    );

    // 'hidden' polyfill (only if "display" is not set)
    if (isHidden && nativeProps.style.display == null) {
      nativeProps.style.display = 'none';
    }

    return {
      displayInside:
        elementOptions.applyElementStyle?.(nativeProps, displayInside) ??
        'flow',
      inheritableStyle,
      nativeProps
    };
  };

  // Transitions and animations are different for each element
  const isShared =
    result != null &&
    !entry.hasMotion &&
    animation == null &&
    inheritedTransitionProperty == null;
  const elementStyle =
    (isShared ? result?.elementStyle : null) ?? resolveElementStyle();
  let { nativeProps } = elementStyle;
  if (isShared && result != null) {
    if (result.elementStyle == null) {
      result.elementStyle = elementStyle;
      if (__DEV__) {
        // Find code that changes the style of every element that shares it
        Object.freeze(nativeProps.style);
      }
    }
    // The style is the same object for each element that shares it, so React
    // Native can skip comparing its properties
    nativeProps = { ...nativeProps };
  }

  const handlers = getInteractionHandlers(entry.pseudoStates, setState);
  if (handlers != null) {
    applyEventHandlers(nativeProps, handlers);
  }

  return {
    animation,
    displayInside: elementStyle.displayInside,
    nativeProps,
    inheritableStyle: elementStyle.inheritableStyle,
    state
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
  const { transitionProperty: inheritedTransitionProperty } = inheritedStyles;

  const inheritableStyle: ReactNativeStyle = {};
  let hasInheritableStyle = false;

  for (const key of inheritedProperties) {
    const value = styleProps.style[key];
    const inheritedValue = inheritedStyles[key];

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
    const viewStyle: ReactNativeStyle = {};
    for (const key in styleProps.style) {
      if (!inheritedPropertySet.has(key)) {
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
