/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type {
  ReactNativeProps,
  ReactNativeStyle,
  ReactNativeStyleValue
} from '../../types/renderer.native';
import type { CustomProperties } from '../../types/styles';
import type { MutableCustomProperties } from '../../types/styles';
import type { IStyleX } from '../../types/styles';

// $FlowFixMe[nonstrict-import]
import * as ReactNative from '../react-native';

import { CSSCalcValue } from './CSSCalcValue';
import { CSSLengthUnitValue } from './CSSLengthUnitValue';
import { CSSTransformValue } from './CSSTransformValue';
import { CSSUnparsedValue } from './typed-om/CSSUnparsedValue';
import { errorMsg, warnMsg } from '../../shared/logUtils';
import { flattenStyle } from './flattenStyleXStyles';
import {
  isNonNegativeLengthStyleKey,
  lengthStyleKeySet
} from './isLengthStyleKey';
import { mediaQueryMatches } from './mediaQueryMatches';
import { CURRENT_COLOR, processStyle } from './processStyle';
import { markStaticStyle } from './staticStyles';
import { resolveVariableReferences } from './customProperties';

export { types } from './types';

export const __customProperties: MutableCustomProperties = {};

/**
 * The create method shim should do initial transforms like
 * renaming/expanding/validating properties, essentially all the steps
 * which can be done at initialization-time (could potentially be done at
 * compile-time in the future).
 */
function _create<
  S extends { readonly [key: string]: { readonly [key: string]: unknown } }
>(styles: S): {
  [key: string]: unknown
} {
  const result: { [key: string]: unknown } = {};
  for (const styleName in styles) {
    const val = styles[styleName];
    if (typeof val === 'function') {
      result[styleName] = (...args: ?(string | number)) => {
        const style = val(...args);
        return processStyle(style);
      };
    } else {
      const style = processStyle(val);
      markStaticStyle(style);
      result[styleName] = style;
    }
  }
  return result;
}
export const create: IStyleX['create'] = _create as $FlowFixMe;

const RE_CAPTURE_VAR_NAME = /^var\((--.*)\)$/;
export const createTheme = (
  baseTokens: Tokens,
  overrides: CustomProperties
): CustomProperties => {
  const result: MutableCustomProperties = { $$theme: 'theme' };
  for (const key in baseTokens) {
    const varName: string = baseTokens[key];
    const customPropName = varName.replace(RE_CAPTURE_VAR_NAME, '$1');
    result[customPropName] = overrides[key];
  }
  markStaticStyle(result);
  return result;
};

export const defineConsts = (constants: {
  [key: string]: string
}): { readonly [key: string]: string } => {
  return Object.freeze(constants);
};

type Tokens = { [key: string]: string };
let defineVarsCount = 1;
let variablesVersion = 0;

/**
 * Variables can be defined after elements have rendered, e.g., by a module that
 * is loaded later. Styles that were resolved before then could be different.
 */
export function getVariablesVersion(): number {
  return variablesVersion;
}

export const defineVars = (tokens: CustomProperties): Tokens => {
  const result: Tokens = {};
  for (const key in tokens) {
    const value = tokens[key];
    // Keys that start with '--' are used as the name of the variable.
    // Other keys are given a unique name.
    const customPropName = key.startsWith('--')
      ? key
      : `--${key}__id__${defineVarsCount++}`;
    result[key] = `var(${customPropName})`;
    // NOTE: it's generally not a good idea to mutate the default context,
    // but defineVars is always called before any component body is evaluated,
    // and so it's safe to do so here.
    __customProperties[customPropName] = value;
  }
  variablesVersion += 1;
  return result;
};

export const firstThatWorks = <T extends string | number>(
  ...values: ReadonlyArray<T>
): T => {
  return values[0];
};

export { keyframes } from './keyframes';

type PositionTry = {
  readonly [k: string]: string | number
};
function _positionTry(p: PositionTry): PositionTry {
  if (__DEV__) {
    errorMsg('css.positionTry() is not supported.');
  }
  return p;
}
export const positionTry: (positionTry: PositionTry) => string =
  _positionTry as $FlowFixMe;

export type ColorScheme = 'light' | 'dark' | 'normal';

type ResolveStyleOptions = Readonly<{
  active?: ?boolean,
  colorScheme: ?('light' | 'dark'),
  customProperties: CustomProperties,
  elementColorScheme?: ?ColorScheme,
  focus?: ?boolean,
  fontScale: number | void,
  fontSize?: ?number,
  hover?: ?boolean,
  inheritedColor?: ?ReactNativeStyleValue,
  inheritedFontSize: ?number,
  inheritedTransitionProperty?: ?ReactNativeStyleValue,
  initialColor?: ?ReactNativeStyleValue,
  prefersReducedMotion: boolean,
  viewportHeight: number,
  viewportScale: number | void,
  viewportWidth: number,
  writingDirection?: ?'ltr' | 'rtl'
}>;

// React Native applies the font scale to these text styles itself.
// It only scales letterSpacing on Android.
function isScaledByReactNative(propName: string): boolean {
  return (
    propName === 'fontSize' ||
    propName === 'lineHeight' ||
    (propName === 'letterSpacing' && ReactNative.Platform.OS === 'android')
  );
}

/**
 * Resolve 'currentcolor' to the color of the element
 */
function resolveCurrentColor(
  color: ?ReactNativeStyleValue,
  { inheritedColor, initialColor }: ResolveStyleOptions
): ReactNativeStyleValue {
  const currentColor =
    color === 'inherit' || color === 'unset'
      ? inheritedColor
      : (color ?? initialColor);
  return currentColor ?? 'black';
}

/**
 * Resolve the color scheme of the element. An element that supports both color
 * schemes, or doesn't state a preference, uses the color scheme of the app.
 */
function resolveColorScheme(
  colorScheme: unknown,
  inheritedColorScheme: ?ColorScheme
): ?ColorScheme {
  if (
    typeof colorScheme !== 'string' ||
    colorScheme === 'inherit' ||
    colorScheme === 'unset'
  ) {
    return inheritedColorScheme;
  }
  const keywords = colorScheme.split(/\s+/);
  const supportsLight = keywords.includes('light');
  const supportsDark = keywords.includes('dark');
  if (supportsLight === supportsDark) {
    return 'normal';
  }
  return supportsDark ? 'dark' : 'light';
}

/**
 * Resolve 'props'
 */
function resolveStyle(
  style:
    | ReadonlyArray<?{ readonly [key: string]: unknown }>
    | { readonly [key: string]: unknown },
  options: ResolveStyleOptions
): { readonly [key: string]: unknown } {
  const {
    active,
    focus,
    fontSize: _fontSize,
    hover,
    inheritedFontSize,
    viewportHeight,
    viewportScale = 1,
    viewportWidth
  } = options;
  const customProperties = options.customProperties || __customProperties;

  const result: { [key: string]: unknown } = {};
  const stylesToReprocess: { [key: string]: unknown } = {};
  let hasStylesToReprocess = false;
  const flatStyle = flattenStyle(style);

  for (const propName in flatStyle) {
    const styleValue = flatStyle[propName];

    // Most values are already resolved
    if (
      (typeof styleValue !== 'object' || styleValue === null) &&
      viewportScale === 1
    ) {
      result[propName] = styleValue;
      continue;
    }

    // Resolve custom property references
    if (styleValue instanceof CSSUnparsedValue) {
      const resolvedValue = resolveVariableReferences(
        propName,
        styleValue,
        customProperties,
        options
      );
      if (resolvedValue != null) {
        hasStylesToReprocess = true;
        stylesToReprocess[propName] = resolvedValue;
      }
      continue;
    }

    // Resolve length units
    if (
      styleValue instanceof CSSLengthUnitValue ||
      styleValue instanceof CSSCalcValue
    ) {
      const fontScale = isScaledByReactNative(propName) ? 1 : options.fontScale;
      const fontSize =
        flatStyle.fontSize != null ? flatStyle.fontSize : _fontSize;
      // If fontSize is being resolved, or there is no fontSize for this style,
      // we use the inherited fontSize.
      let relativeFontSize = inheritedFontSize;
      if (propName !== 'fontSize' && fontSize != null) {
        // If the style contains a fontSize, it must first be resolved and then
        // used as the "inherited" value to resolve other lengths correctly.
        if (typeof fontSize !== 'number') {
          hasStylesToReprocess = true;
          stylesToReprocess[propName] = styleValue;
          continue;
        }
        relativeFontSize = fontSize;
      }
      const pixelValue = styleValue.resolvePixelValue({
        fontScale,
        inheritedFontSize: relativeFontSize,
        viewportHeight,
        viewportScale,
        viewportWidth
      });
      // calc() is clamped to the range of the property
      result[propName] =
        styleValue instanceof CSSCalcValue &&
        isNonNegativeLengthStyleKey(propName)
          ? Math.max(0, pixelValue)
          : pixelValue;
      continue;
    }

    if (styleValue instanceof CSSTransformValue) {
      result[propName] = styleValue.resolveTransformValue(viewportScale);
      continue;
    }
    if (
      viewportScale !== 1 &&
      typeof styleValue === 'number' &&
      lengthStyleKeySet.has(propName)
    ) {
      result[propName] = styleValue * viewportScale;
      continue;
    }

    // Resolve the object-value syntax
    if (
      styleValue != null &&
      typeof styleValue === 'object' &&
      Object.hasOwn(styleValue, 'default')
    ) {
      let activeVariant = 'default';
      if (Object.hasOwn(styleValue, ':hover') && hover === true) {
        activeVariant = ':hover';
      }
      if (Object.hasOwn(styleValue, ':focus') && focus === true) {
        activeVariant = ':focus';
      }
      if (Object.hasOwn(styleValue, ':active') && active === true) {
        activeVariant = ':active';
      }
      // Just picks the last MQ in order that matches.
      // TODO: decide how StyleX should handle multiple MQs.
      for (const variant in styleValue) {
        if (
          variant.startsWith('@media') &&
          mediaQueryMatches(variant, options)
        ) {
          activeVariant = variant;
        }
      }
      hasStylesToReprocess = true;
      stylesToReprocess[propName] = styleValue[activeVariant];
      continue;
    }

    // Resolve textShadow
    if (propName === 'textShadow') {
      // $FlowExpectedError[unsafe-object-assign]
      Object.assign(result, styleValue);
      continue;
    }

    result[propName] = styleValue;
  }

  if (hasStylesToReprocess) {
    const processedStyles = processStyle(stylesToReprocess, true);
    // We can end up re-processing values without a fontSize (since it might already be resolved),
    // which generates incorrect 'em'-based values. Passing the fontSize back in avoids this.
    // However, if the fontSize is already a number it could be incorrectly scaled so it must be
    // passed in as an option instead of a style.
    const resolvedFontSize = result.fontSize;
    const fontSizeStyle =
      resolvedFontSize != null && typeof resolvedFontSize !== 'number'
        ? { fontSize: resolvedFontSize }
        : null;
    const nextStyles =
      fontSizeStyle != null
        ? [fontSizeStyle, processedStyles]
        : processedStyles;
    const nextOptions =
      resolvedFontSize != null && typeof resolvedFontSize === 'number'
        ? { ...options, fontSize: resolvedFontSize }
        : options;

    const resolvedStyles = resolveStyle(nextStyles, nextOptions);
    // $FlowExpectedError[unsafe-object-assign]
    Object.assign(result, resolvedStyles);
  }

  return result;
}

// The properties that 'props' has a polyfill for. Every other property is copied,
// without comparing it with the name of each polyfill.
const polyfilledProperties: ReadonlySet<string> = new Set([
  'blockSize',
  'borderBlockColor',
  'borderBlockEndColor',
  'borderBlockEndStyle',
  'borderBlockEndWidth',
  'borderBlockStartColor',
  'borderBlockStartStyle',
  'borderBlockStartWidth',
  'borderBlockStyle',
  'borderBlockWidth',
  'borderInlineColor',
  'borderInlineEndColor',
  'borderInlineEndStyle',
  'borderInlineEndWidth',
  'borderInlineStartColor',
  'borderInlineStartStyle',
  'borderInlineStartWidth',
  'borderInlineStyle',
  'borderInlineWidth',
  'borderStyle',
  'borderWidth',
  'caretColor',
  'colorScheme',
  'inlineSize',
  'lineClamp',
  'maxBlockSize',
  'maxInlineSize',
  'minBlockSize',
  'minInlineSize',
  'outlineStyle',
  'outlineWidth',
  'paddingBlock',
  'paddingBlockEnd',
  'paddingBlockStart',
  'paddingInline',
  'paddingInlineEnd',
  'paddingInlineStart',
  'placeContent',
  'placeholderTextColor',
  'visibility',
  'willChange'
]);

export function props(
  this: ResolveStyleOptions,
  ...style: ReadonlyArray<?{ readonly [key: string]: unknown }>
): ReactNativeProps {
  let options = this;

  const nativeProps: ReactNativeProps = { style: {} };
  const nextStyle: ReactNativeStyle = nativeProps.style;

  const unresolvedStyle =
    style.length === 1 && style[0] != null && !Array.isArray(style[0])
      ? style[0]
      : flattenStyle(style);

  // light-dark() depends on the color scheme of the element, so resolve it first
  if (unresolvedStyle.colorScheme != null) {
    const { colorScheme } = resolveStyle(
      { colorScheme: unresolvedStyle.colorScheme },
      options
    );
    options = {
      ...options,
      elementColorScheme: resolveColorScheme(
        colorScheme,
        options.elementColorScheme
      )
    };
  }

  const flatStyle = resolveStyle(unresolvedStyle, options) as $FlowFixMe;

  for (const styleProp in flatStyle) {
    let styleValue = flatStyle[styleProp];

    if (styleValue === CURRENT_COLOR) {
      styleValue = resolveCurrentColor(flatStyle.color, options) as $FlowFixMe;
      if (options.inheritedTransitionProperty != null) {
        // The inherited color can be an animated value
        nativeProps.animated = true;
      }
    }

    if (!polyfilledProperties.has(styleProp)) {
      nextStyle[styleProp] = styleValue;
    }
    // block/inlineSize
    else if (styleProp === 'blockSize') {
      nextStyle.height ??= styleValue;
    } else if (styleProp === 'inlineSize') {
      nextStyle.width ??= styleValue;
    } else if (styleProp === 'maxBlockSize') {
      nextStyle.maxHeight ??= styleValue;
    } else if (styleProp === 'minBlockSize') {
      nextStyle.minHeight ??= styleValue;
    } else if (styleProp === 'maxInlineSize') {
      nextStyle.maxWidth ??= styleValue;
    } else if (styleProp === 'minInlineSize') {
      nextStyle.minWidth ??= styleValue;
    }
    // borderBlock
    else if (styleProp === 'borderBlockColor') {
      nextStyle.borderTopColor ??= styleValue;
      nextStyle.borderBottomColor ??= styleValue;
    } else if (styleProp === 'borderBlockStyle') {
      nextStyle.borderTopStyle ??= styleValue;
      nextStyle.borderBottomStyle ??= styleValue;
    } else if (styleProp === 'borderBlockWidth') {
      nextStyle.borderTopWidth ??= styleValue;
      nextStyle.borderBottomWidth ??= styleValue;
    } else if (styleProp === 'borderBlockEndColor') {
      nextStyle.borderBottomColor = flatStyle.borderBottomColor ?? styleValue;
    } else if (styleProp === 'borderBlockEndStyle') {
      nextStyle.borderBottomStyle = flatStyle.borderBottomStyle ?? styleValue;
    } else if (styleProp === 'borderBlockEndWidth') {
      nextStyle.borderBottomWidth = flatStyle.borderBottomWidth ?? styleValue;
    } else if (styleProp === 'borderBlockStartColor') {
      nextStyle.borderTopColor = flatStyle.borderTopColor ?? styleValue;
    } else if (styleProp === 'borderBlockStartStyle') {
      nextStyle.borderTopStyle = flatStyle.borderTopStyle ?? styleValue;
    } else if (styleProp === 'borderBlockStartWidth') {
      nextStyle.borderTopWidth = flatStyle.borderTopWidth ?? styleValue;
    }
    // borderInline
    else if (styleProp === 'borderInlineColor') {
      nextStyle.borderStartColor ??= styleValue;
      nextStyle.borderEndColor ??= styleValue;
    } else if (styleProp === 'borderInlineStyle') {
      nextStyle.borderStartStyle ??= styleValue;
      nextStyle.borderEndStyle ??= styleValue;
    } else if (styleProp === 'borderInlineWidth') {
      nextStyle.borderStartWidth ??= styleValue;
      nextStyle.borderEndWidth ??= styleValue;
    } else if (styleProp === 'borderInlineEndColor') {
      nextStyle.borderEndColor = styleValue;
    } else if (styleProp === 'borderInlineEndStyle') {
      nextStyle.borderEndStyle = styleValue;
    } else if (styleProp === 'borderInlineEndWidth') {
      nextStyle.borderEndWidth = styleValue;
    } else if (styleProp === 'borderInlineStartColor') {
      nextStyle.borderStartColor = styleValue;
    } else if (styleProp === 'borderInlineStartStyle') {
      nextStyle.borderStartStyle = styleValue;
    } else if (styleProp === 'borderInlineStartWidth') {
      nextStyle.borderStartWidth = styleValue;
    }
    // borderStyle:"none" polyfill
    else if (styleProp === 'borderStyle' && styleValue === 'none') {
      nextStyle.borderWidth = 0;
    } else if (styleProp === 'borderWidth') {
      nextStyle.borderWidth ??= styleValue;
    }
    // caretColor polyfill
    else if (styleProp === 'caretColor') {
      if (styleValue === 'transparent') {
        nativeProps.caretHidden = true;
      } else {
        nativeProps.cursorColor = styleValue;
      }
    }
    // colorScheme polyfill
    // Note: this is only used to resolve the styles of descendants
    else if (styleProp === 'colorScheme') {
      if (options.elementColorScheme != null) {
        nextStyle.colorScheme = options.elementColorScheme;
      }
    }
    // lineClamp polyfill
    else if (styleProp === 'lineClamp') {
      nativeProps.numberOfLines = styleValue;
    }
    // outlineStyle:"none" polyfill
    else if (styleProp === 'outlineStyle' && styleValue === 'none') {
      nextStyle.outlineWidth = 0;
    } else if (styleProp === 'outlineWidth') {
      nextStyle.outlineWidth ??= styleValue;
    }
    // paddingBlock
    // Android text inputs use their default padding if given the logical styles.
    else if (styleProp === 'paddingBlock') {
      nextStyle.paddingVertical = styleValue;
    } else if (styleProp === 'paddingBlockStart') {
      nextStyle.paddingTop ??= styleValue;
    } else if (styleProp === 'paddingBlockEnd') {
      nextStyle.paddingBottom ??= styleValue;
    }
    // paddingInline
    else if (styleProp === 'paddingInline') {
      nextStyle.paddingHorizontal = styleValue;
    } else if (styleProp === 'paddingInlineStart') {
      nextStyle.paddingStart = styleValue;
    } else if (styleProp === 'paddingInlineEnd') {
      nextStyle.paddingEnd = styleValue;
    }
    // '::placeholder' polyfill
    else if (styleProp === 'placeholderTextColor') {
      nativeProps.placeholderTextColor = styleValue;
    }
    // visibility polyfill
    // Note: we can't polyfill nested visibility changes
    else if (styleProp === 'visibility') {
      if (styleValue === 'hidden' || styleValue === 'collapse') {
        nextStyle.opacity = 0;
        nativeProps.accessibilityElementsHidden = true;
        nativeProps.importantForAccessibility = 'no-hide-descendants';
        nativeProps.focusable = false;
        nativeProps.pointerEvents = 'none';
      }
    }
    // placeContent polyfill
    else if (styleProp === 'placeContent') {
      nextStyle.alignContent ??= styleValue;
      nextStyle.justifyContent ??= styleValue;
    }
    // willChange polyfill
    else if (styleProp === 'willChange') {
      if (typeof styleValue === 'string' && styleValue !== 'auto') {
        nativeProps.renderToHardwareTextureAndroid = true;
      }
    }
    // Everything else
    else {
      nextStyle[styleProp] = styleValue;
    }
  }

  if (__DEV__) {
    const displayValue = nextStyle.display;

    // Warning message if using unsupported display style
    if (
      displayValue != null &&
      displayValue !== 'flex' &&
      displayValue !== 'none' &&
      displayValue !== 'block'
    ) {
      warnMsg(`"display:${String(displayValue)}" is not a supported value`);
    }

    // Error message if using flex properties without "display:flex"
    // being set. React Native is always using "flex" layout but web
    // uses "flow" layout by default, which can lead to layout
    // divergence if building for native first.
    if (
      displayValue == null ||
      (displayValue !== 'flex' && displayValue !== 'none')
    ) {
      [
        'alignContent',
        'alignItems',
        'columnGap',
        'flexDirection',
        'flexWrap',
        'gap',
        'justifyContent',
        'rowGap'
      ].forEach((styleProp) => {
        const value = nextStyle[styleProp];
        if (value != null) {
          errorMsg(
            `"display:flex" is required for "${styleProp}" to have an effect.`
          );
        }
      });
    }
  }

  nativeProps.style = nextStyle;

  return nativeProps;
}
