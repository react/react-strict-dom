/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import { CSSCalcValue } from './CSSCalcValue';
import { CSSLengthUnitValue } from './CSSLengthUnitValue';
import { CSSUnparsedValue } from './typed-om/CSSUnparsedValue';

import { errorMsg, warnMsg } from '../../shared/logUtils';
import { isAllowedShortFormValue } from './isAllowedShortFormValue';
import { isAllowedStyleKey } from './isAllowedStyleKey';
import {
  isNonNegativeLengthStyleKey,
  lengthStyleKeySet
} from './isLengthStyleKey';
import { parseTextShadow } from './parseTextShadow';
import { parseTimeValue } from './parseTimeValue';
import { parseTransform } from './parseTransform';
import { stringNeedsResolution } from './customProperties';

// Keys that should be excluded from inherit/unset processing
const excludedFromInherit = new Set<string>([
  ':active',
  ':focus',
  ':hover',
  'default'
]);

const inheritedProperties = new Set<string>([
  'color',
  'colorScheme',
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
  'whiteSpace'
]);

const outlineWidthKeywords = new Map<string, number>([
  ['thin', 1],
  ['medium', 3],
  ['thick', 5]
]);

const placeContentValidValues = new Set<string>([
  'center',
  'flex-end',
  'flex-start',
  // distributed alignment
  'space-around',
  'space-between',
  'space-evenly'
]);

const timeValuedProperties = new Set<string>([
  'animationDelay',
  'animationDuration',
  'transitionDelay',
  'transitionDuration'
]);

const unsupportedValues = new Set<string>(['initial']);

// Resolved by css.props(), once the color of the element is known
export const CURRENT_COLOR = 'currentcolor';

export function processStyle(
  style: { readonly [key: string]: unknown },
  skipValidation?: boolean
): { readonly [key: string]: unknown } {
  const result: { [key: string]: unknown } = {};

  for (const propName in style) {
    let styleValue = style[propName];

    // Ignore undefined values so they don't override earlier styles. Object
    // values are identified by their 'default' key, so it must be kept.
    if (styleValue === undefined && propName !== 'default') {
      continue;
    }

    if (skipValidation !== true && !isAllowedStyleKey(propName)) {
      if (__DEV__) {
        warnMsg(`unsupported style property "${propName}"`);
      }
      continue;
    }

    // Polyfill support for calc(), before the value is processed any further.
    // Conditional values are left until the property they're for is known.
    if (
      typeof styleValue === 'string' &&
      styleValue.includes('calc(') &&
      !stringNeedsResolution(styleValue)
    ) {
      if (propName === 'default' || /^[:@]/.test(propName)) {
        result[propName] = styleValue;
        continue;
      }
      let calcValue = CSSCalcValue.parse(styleValue);
      if (
        typeof calcValue === 'string' &&
        isNonNegativeLengthStyleKey(propName)
      ) {
        // calc() is clamped to the range of the property
        calcValue = calcValue.replace(/^-[\d.]+(?=[a-z%]*$)/, '0');
      }
      const number = typeof calcValue === 'string' ? Number(calcValue) : NaN;
      if (
        calcValue == null ||
        // Lengths need a unit
        (!isNaN(number) &&
          propName !== 'lineHeight' &&
          lengthStyleKeySet.has(propName))
      ) {
        if (__DEV__) {
          warnMsg(`unsupported style value in "${propName}:${styleValue}"`);
        }
        continue;
      }
      if (typeof calcValue !== 'string') {
        result[propName] = calcValue;
        continue;
      }
      styleValue = isNaN(number) ? calcValue : number;
    }

    // Object values
    if (typeof styleValue === 'object' && styleValue != null) {
      if (propName === '::placeholder') {
        const placeholderStyleProps = Object.keys(styleValue);
        for (let i = 0; i < placeholderStyleProps.length; i++) {
          const prop = placeholderStyleProps[i];
          if (prop === 'color') {
            const { color } = processStyle({ color: styleValue.color });
            if (color !== undefined) {
              // The placeholder inherits the color of its element
              result.placeholderTextColor =
                color === 'inherit' || color === 'unset'
                  ? CURRENT_COLOR
                  : color;
            }
          } else {
            if (__DEV__) {
              warnMsg(`unsupported "::placeholder" style property "${prop}"`);
            }
          }
        }
        continue;
      } else if (Object.hasOwn(styleValue, 'default')) {
        result[propName] = processStyle(styleValue);
        continue;
      }
    }

    // String values
    else if (typeof styleValue === 'string') {
      // Polyfill support for string '0' on Android
      if (styleValue === '0') {
        result[propName] = 0;
        continue;
      }
      // Polyfill support for 'currentcolor'
      // (check the length first to avoid allocating a string for every value)
      if (
        styleValue.length === CURRENT_COLOR.length &&
        styleValue.toLowerCase() === CURRENT_COLOR
      ) {
        // 'color:currentcolor' is the same as 'color:inherit'
        result[propName] = propName === 'color' ? 'inherit' : CURRENT_COLOR;
        continue;
      }
      // Polyfill support for custom property references and light-dark()
      // (do this first)
      if (stringNeedsResolution(styleValue)) {
        result[propName] = CSSUnparsedValue.parse(propName, styleValue);
        continue;
      }
      // Warn for unsupported caretColor values
      else if (propName === 'caretColor' && styleValue === 'auto') {
        if (__DEV__) {
          warnMsg(
            `unsupported style value in "${propName}:${String(styleValue)}"`
          );
        }
        continue;
      }
      // Workaround unsupported objectFit values
      else if (propName === 'objectFit' && styleValue === 'none') {
        result[propName] = 'scale-down';
        continue;
      }
      // Polyfill support for string opacity on Android
      else if (propName === 'opacity') {
        result[propName] = parseFloat(styleValue);
        continue;
      }
      // Polyfill outlineWidth keywords
      else if (
        propName === 'outlineWidth' &&
        outlineWidthKeywords.has(styleValue)
      ) {
        result[propName] = outlineWidthKeywords.get(styleValue);
        continue;
      }
      // Polyfill placeContent
      else if (propName === 'placeContent') {
        // None of these values are supported in RN for both properties.
        if (!placeContentValidValues.has(styleValue)) {
          if (__DEV__) {
            warnMsg(
              `unsupported style value in "${propName}:${String(styleValue)}"`
            );
          }
          continue;
        }
      }
      // Workaround unsupported position values
      else if (
        propName === 'position' &&
        (styleValue === 'fixed' || styleValue === 'sticky')
      ) {
        const fallback = styleValue === 'fixed' ? 'absolute' : 'relative';
        if (__DEV__) {
          warnMsg(
            `unsupported style value in "position:${styleValue}". Falling back to "position:${fallback}".`
          );
        }
        result[propName] = fallback;
        continue;
      }
      // Polyfill textShadow
      else if (propName === 'textShadow') {
        result[propName] = parseTextShadow(styleValue);
        continue;
      }
      // Polyfill transform as string value
      else if (propName === 'transform') {
        result[propName] = parseTransform(styleValue);
        continue;
      }
      // Polyfill time-valued string values (e.g., '1000ms' => 1000)
      else if (
        timeValuedProperties.has(propName) &&
        !styleValue.includes(',')
      ) {
        result[propName] = parseTimeValue(styleValue);
        continue;
      }

      const maybeLengthUnitValue = CSSLengthUnitValue.parse(styleValue);
      if (maybeLengthUnitValue != null) {
        result[propName] = maybeLengthUnitValue;
        continue;
        // React Native doesn't support these keywords or functions
      } else if (styleValue === 'inherit' || styleValue === 'unset') {
        // direction has native support for 'inherit'
        if (propName === 'direction') {
          result[propName] = 'inherit';
          continue;
        }
        // inherited properties polyfill 'inherit' in useStyleProps
        else if (
          !excludedFromInherit.has(propName) &&
          !inheritedProperties.has(propName)
        ) {
          if (__DEV__) {
            warnMsg(
              `unsupported style value in "${propName}:${String(styleValue)}"`
            );
          }
          continue;
        }
      } else if (unsupportedValues.has(styleValue)) {
        if (__DEV__) {
          warnMsg(
            `unsupported style value in "${propName}:${String(styleValue)}"`
          );
        }
        continue;
      } else if (!isAllowedShortFormValue(propName, styleValue)) {
        if (__DEV__) {
          errorMsg(
            `invalid style value in "${propName}:${String(styleValue)}". Shortform properties cannot contain multiple values. Please use longform properties.`
          );
        }
        continue;
      }
    }

    // Number values
    else if (typeof styleValue === 'number') {
      // Polyfill numeric fontWeight (for desktop)
      if (propName === 'fontWeight') {
        result[propName] = styleValue.toString();
        continue;
      }
      // Normalize unitless lineHeight to string
      if (propName === 'lineHeight') {
        result[propName] = styleValue.toString();
        continue;
      }
    }

    // Everything else
    result[propName] = styleValue;
  }

  return result;
}
