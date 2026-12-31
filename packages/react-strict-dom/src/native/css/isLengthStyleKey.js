/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

export const lengthStyleKeySet: Set<string> = new Set([
  'blockSize',
  'borderBottomLeftRadius',
  'borderBottomRightRadius',
  'borderBottomWidth',
  'borderBlockWidth',
  'borderBlockEndWidth',
  'borderBlockStartWidth',
  'borderEndEndRadius',
  'borderEndStartRadius',
  'borderInlineWidth',
  'borderInlineEndWidth',
  'borderInlineStartWidth',
  'borderLeftWidth',
  'borderRadius',
  'borderRightWidth',
  'borderStartEndRadius',
  'borderStartStartRadius',
  'borderTopLeftRadius',
  'borderTopRightRadius',
  'borderTopWidth',
  'borderWidth',
  'bottom',
  'columnGap',
  'fontSize',
  'gap',
  'height',
  'inlineSize',
  'inset',
  'insetBlock',
  'insetBlockEnd',
  'insetBlockStart',
  'insetInline',
  'insetInlineEnd',
  'insetInlineStart',
  'left',
  'lineHeight',
  'margin',
  'marginBlock',
  'marginBlockEnd',
  'marginBlockStart',
  'marginBottom',
  'marginInline',
  'marginInlineEnd',
  'marginInlineStart',
  'marginLeft',
  'marginRight',
  'marginTop',
  'maxBlockSize',
  'maxHeight',
  'maxInlineSize',
  'maxWidth',
  'minBlockSize',
  'minHeight',
  'minInlineSize',
  'minWidth',
  'outlineOffset',
  'outlineWidth',
  'padding',
  'paddingBlock',
  'paddingBlockEnd',
  'paddingBlockStart',
  'paddingBottom',
  'paddingInline',
  'paddingInlineEnd',
  'paddingInlineStart',
  'paddingLeft',
  'paddingRight',
  'paddingTop',
  'right',
  'rowGap',
  'top',
  'width'
]);

const RE_SIGNED_LENGTH = /^(bottom|inset|left|margin|outlineOffset|right|top)/;

/**
 * Lengths that can't be negative, e.g., sizes and padding
 */
export function isNonNegativeLengthStyleKey(propName: string): boolean {
  return (
    propName === 'flexBasis' ||
    (lengthStyleKeySet.has(propName) && !RE_SIGNED_LENGTH.test(propName))
  );
}
