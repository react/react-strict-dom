/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { StrictReactDOMProps } from '../types/StrictReactDOMProps';
import type { StrictReactDOMAnchorProps } from '../types/StrictReactDOMAnchorProps';
import type { StrictReactDOMButtonProps } from '../types/StrictReactDOMButtonProps';
import type { StrictReactDOMImageProps } from '../types/StrictReactDOMImageProps';
import type { StrictReactDOMInputProps } from '../types/StrictReactDOMInputProps';
import type { StrictReactDOMLabelProps } from '../types/StrictReactDOMLabelProps';
import type { StrictReactDOMListItemProps } from '../types/StrictReactDOMListItemProps';
import type { StrictReactDOMOptionProps } from '../types/StrictReactDOMOptionProps';
import type { StrictReactDOMOptionGroupProps } from '../types/StrictReactDOMOptionGroupProps';
import type { StrictReactDOMSelectProps } from '../types/StrictReactDOMSelectProps';
import type { StrictReactDOMTextAreaProps } from '../types/StrictReactDOMTextAreaProps';

// $FlowFixMe[nonstrict-import]
import { createStrictDOMComponent as createStrict } from './modules/createStrictDOMComponent';
// $FlowFixMe[nonstrict-import]
import { createStrictDOMImageComponent as createStrictImage } from './modules/createStrictDOMImageComponent';
// $FlowFixMe[nonstrict-import]
import { createStrictDOMTextComponent as createStrictText } from './modules/createStrictDOMTextComponent';
// $FlowFixMe[nonstrict-import]
import { createStrictDOMTextInputComponent as createStrictTextInput } from './modules/createStrictDOMTextInputComponent';
// $FlowFixMe[nonstrict-import]
import * as ReactNative from './react-native';
import * as css from './css';

const styles = css.create({
  defaults: {
    // Default styles on web but missing in React Native
    boxSizing: 'content-box',
    position: 'static'
  },
  bold: {
    fontWeight: 'bold'
  },
  italic: {
    fontStyle: 'italic'
  },
  a: {
    color: 'blue',
    textDecorationLine: 'underline'
  },
  button: {
    borderWidth: 1
  },
  code: {
    fontFamily: ReactNative.Platform.select({
      ios: 'Menlo',
      default: 'monospace'
    })
  },
  heading: {
    fontSize: '1.5rem',
    fontWeight: 'bold'
  },
  hr: {
    backgroundColor: 'black',
    boxSizing: 'border-box',
    height: 1
  },
  img: {
    objectFit: 'fill'
  },
  input: {
    borderWidth: 1
  },
  lineThrough: {
    textDecorationLine: 'line-through'
  },
  textarea: {
    borderWidth: 1,
    verticalAlign: 'top'
  },
  underline: {
    textDecorationLine: 'underline'
  },
  mark: {
    backgroundColor: 'yellow',
    color: 'black'
  }
});

const headingProps = {
  style: [styles.defaults, styles.heading]
};

/**
 * "a" (inline)
 */
export const a: component(
  ref?: React.RefSetter<HTMLAnchorElement>,
  ...StrictReactDOMAnchorProps
) = createStrictText<HTMLAnchorElement, StrictReactDOMAnchorProps>('a', {
  style: [styles.defaults, styles.a]
});

/**
 * "article" (block)
 */
export const article: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('article', {
  style: styles.defaults
});

/**
 * "aside" (block)
 */
export const aside: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('aside', {
  style: styles.defaults
});

/**
 * "b" (inline)
 */
export const b: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('b', {
  style: [styles.defaults, styles.bold]
});

/**
 * "bdi" (inline)
 */
export const bdi: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('bdi', {
  style: styles.defaults
});

/**
 * "bdo" (inline)
 */
export const bdo: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('bdo', {
  style: styles.defaults
});

/**
 * "blockquote" (block)
 */
export const blockquote: component(
  ref?: React.RefSetter<HTMLQuoteElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLQuoteElement, StrictReactDOMProps>('blockquote', {
  style: styles.defaults
});

/**
 * "br"
 */
export const br: component(
  ref?: React.RefSetter<HTMLBRElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLBRElement, StrictReactDOMProps>('br');

/**
 * "button" (inline-block)
 */
export const button: component(
  ref?: React.RefSetter<HTMLButtonElement>,
  ...StrictReactDOMButtonProps
) = createStrict<HTMLButtonElement, StrictReactDOMButtonProps>('button', {
  style: [styles.defaults, styles.button],
  type: 'button'
});

/**
 * "code" (inline)
 */
export const code: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('code', {
  style: [styles.defaults, styles.code]
});

/**
 * "del" (inline)
 */
export const del: component(
  ref?: React.RefSetter<HTMLModElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLModElement, StrictReactDOMProps>('del', {
  style: [styles.defaults, styles.lineThrough]
});

/**
 * "div" (block)
 */
export const div: component(
  ref?: React.RefSetter<HTMLDivElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLDivElement, StrictReactDOMProps>('div', {
  style: styles.defaults
});

/**
 * "em" (inline)
 */
export const em: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('em', {
  style: [styles.defaults, styles.italic]
});

/**
 * "fieldset" (block)
 */
export const fieldset: component(
  ref?: React.RefSetter<HTMLFieldSetElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLFieldSetElement, StrictReactDOMProps>('fieldset', {
  style: styles.defaults
});

/**
 * "footer" (block)
 */
export const footer: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('footer', {
  style: styles.defaults
});

/**
 * "form" (block)
 */
export const form: component(
  ref?: React.RefSetter<HTMLFormElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLFormElement, StrictReactDOMProps>('form', {
  style: styles.defaults
});

/**
 * "h1-h6" (block)
 */
export const h1: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h1',
  headingProps
);
export const h2: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h2',
  headingProps
);
export const h3: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h3',
  headingProps
);
export const h4: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h4',
  headingProps
);
export const h5: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h5',
  headingProps
);
export const h6: component(
  ref?: React.RefSetter<HTMLHeadingElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLHeadingElement, StrictReactDOMProps>(
  'h6',
  headingProps
);

/**
 * "header" (block)
 */
export const header: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('header', {
  style: styles.defaults
});

/**
 * "hr" (block)
 */
export const hr: component(
  ref?: React.RefSetter<HTMLHRElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLHRElement, StrictReactDOMProps>('hr', {
  style: [styles.defaults, styles.hr]
});

/**
 * "i" (inline)
 */
export const i: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('i', {
  style: [styles.defaults, styles.italic]
});

/**
 * "img" (inline)
 */
export const img: component(
  ref?: React.RefSetter<HTMLImageElement>,
  ...StrictReactDOMImageProps
) = createStrictImage<HTMLImageElement, StrictReactDOMImageProps>('img', {
  style: [styles.defaults, styles.img]
});

/**
 * "input" (inline-block)
 */
export const input: component(
  ref?: React.RefSetter<HTMLInputElement>,
  ...StrictReactDOMInputProps
) = createStrictTextInput<HTMLInputElement, StrictReactDOMInputProps>('input', {
  style: [styles.defaults, styles.input]
});

/**
 * "ins" (inline)
 */
export const ins: component(
  ref?: React.RefSetter<HTMLModElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLModElement, StrictReactDOMProps>('ins', {
  style: [styles.defaults, styles.underline]
});

/**
 * "kbd" (inline)
 */
export const kbd: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('kbd', {
  style: [styles.defaults, styles.code]
});

/**
 * "label" (inline)
 */
export const label: component(
  ref?: React.RefSetter<HTMLLabelElement>,
  ...StrictReactDOMLabelProps
) = createStrictText<HTMLLabelElement, StrictReactDOMLabelProps>('label', {
  style: styles.defaults
});

/**
 * "li" (block)
 */
export const li: component(
  ref?: React.RefSetter<HTMLLIElement>,
  ...StrictReactDOMListItemProps
) = createStrict<HTMLLIElement, StrictReactDOMListItemProps>('li', {
  style: styles.defaults
});

/**
 * "main" (block)
 */
export const main: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('main', {
  style: styles.defaults
});

/**
 * "mark" (inline)
 */
export const mark: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('mark', {
  style: [styles.defaults, styles.mark]
});

/**
 * "nav" (block)
 */
export const nav: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('nav', {
  style: styles.defaults
});

/**
 * "ol" (block)
 */
export const ol: component(
  ref?: React.RefSetter<HTMLOListElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLOListElement, StrictReactDOMProps>('ol', {
  style: styles.defaults
});

/**
 * "optgroup" (block)
 */
export const optgroup: component(
  ref?: React.RefSetter<HTMLOptGroupElement>,
  ...StrictReactDOMOptionGroupProps
) = createStrict<HTMLOptGroupElement, StrictReactDOMOptionGroupProps>(
  'optgroup',
  {
    style: styles.defaults
  }
);

/**
 * "option"
 */
export const option: component(
  ref?: React.RefSetter<HTMLOptionElement>,
  ...StrictReactDOMOptionProps
) = createStrictText<HTMLOptionElement, StrictReactDOMOptionProps>('option', {
  style: styles.defaults
});

/**
 * "p" (block)
 */
export const p: component(
  ref?: React.RefSetter<HTMLParagraphElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLParagraphElement, StrictReactDOMProps>('p', {
  style: styles.defaults
});

/**
 * "pre" (block)
 */
export const pre: component(
  ref?: React.RefSetter<HTMLPreElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLPreElement, StrictReactDOMProps>('pre', {
  style: [styles.defaults, styles.code]
});

/**
 * "s" (inline)
 */
export const s: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('s', {
  style: [styles.defaults, styles.lineThrough]
});

/**
 * "section" (block)
 */
export const section: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLElement, StrictReactDOMProps>('section', {
  style: styles.defaults
});

/**
 * "select" (inline-block)
 */
export const select: component(
  ref?: React.RefSetter<HTMLSelectElement>,
  ...StrictReactDOMSelectProps
) = createStrict<HTMLSelectElement, StrictReactDOMSelectProps>('select', {
  style: styles.defaults
});

/**
 * "span" (inline)
 */
export const span: component(
  ref?: React.RefSetter<HTMLSpanElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLSpanElement, StrictReactDOMProps>('span', {
  style: styles.defaults
});

/**
 * "strong" (inline)
 */
export const strong: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('strong', {
  style: [styles.defaults, styles.bold]
});

/**
 * "sub" (inline)
 */
export const sub: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('sub', {
  style: styles.defaults
});

/**
 * "sup" (inline)
 */
export const sup: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('sup', {
  style: styles.defaults
});

/**
 * "textarea" (inline-block)
 */
export const textarea: component(
  ref?: React.RefSetter<HTMLTextAreaElement>,
  ...StrictReactDOMTextAreaProps
) = createStrictTextInput<HTMLTextAreaElement, StrictReactDOMTextAreaProps>(
  'textarea',
  {
    style: [styles.defaults, styles.textarea]
  }
);

/**
 * "u" (inline)
 */
export const u: component(
  ref?: React.RefSetter<HTMLElement>,
  ...StrictReactDOMProps
) = createStrictText<HTMLElement, StrictReactDOMProps>('u', {
  style: [styles.defaults, styles.underline]
});

/**
 * "ul" (block)
 */
export const ul: component(
  ref?: React.RefSetter<HTMLUListElement>,
  ...StrictReactDOMProps
) = createStrict<HTMLUListElement, StrictReactDOMProps>('ul', {
  style: styles.defaults
});
