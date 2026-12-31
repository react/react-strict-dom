/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { Styles } from './styles';
import type {
  StrictClickEvent,
  StrictKeyEvent,
  StrictOpaqueEventHandler
} from './StrictReactDOMEvents';

// Excludes all abstract roles that should not be used by authors.
type AriaRole =
  | 'alert'
  | 'alertdialog'
  | 'application'
  | 'article'
  | 'banner'
  | 'blockquote'
  | 'button'
  | 'caption'
  | 'cell'
  | 'checkbox'
  | 'code'
  | 'columnheader'
  | 'combobox'
  | 'complementary'
  | 'contentinfo'
  | 'definition'
  | 'deletion'
  | 'dialog'
  | 'document'
  | 'emphasis'
  | 'feed'
  | 'figure'
  | 'form'
  | 'grid'
  | 'gridcell'
  | 'group'
  | 'heading'
  | 'img'
  | 'input'
  | 'insertion'
  | 'link'
  | 'list'
  | 'listbox'
  | 'listitem'
  | 'log'
  | 'main'
  | 'marquee'
  | 'math'
  | 'menu'
  | 'menubar'
  | 'menuitem'
  | 'menuitemcheckbox'
  | 'menuitemradio'
  | 'meter'
  | 'navigation'
  | 'none'
  | 'note'
  | 'option'
  | 'paragraph'
  | 'progressbar'
  | 'radio'
  | 'radiogroup'
  | 'region'
  | 'row'
  | 'rowgroup'
  | 'rowheader'
  | 'scrollbar'
  | 'search'
  | 'searchbox'
  | 'separator'
  | 'slider'
  | 'spinbutton'
  | 'status'
  | 'strong'
  | 'subscript'
  | 'superscript'
  | 'switch'
  | 'tab'
  | 'table'
  | 'tablist'
  | 'tabpanel'
  | 'term'
  | 'textbox'
  | 'time'
  | 'timer'
  | 'toolbar'
  | 'tooltip'
  | 'tree'
  | 'treegrid'
  | 'treeitem';

export type AutoComplete = ?(
  | 'additional-name'
  | 'address-line1'
  | 'address-line2'
  | 'birthdate-day'
  | 'birthdate-full'
  | 'birthdate-month'
  | 'birthdate-year'
  | 'cc-csc'
  | 'cc-exp'
  | 'cc-exp-day'
  | 'cc-exp-month'
  | 'cc-exp-year'
  | 'cc-number'
  | 'cc-name'
  | 'cc-given-name'
  | 'cc-middle-name'
  | 'cc-family-name'
  | 'cc-type'
  | 'country'
  | 'current-password'
  | 'email'
  | 'family-name'
  | 'gender'
  | 'given-name'
  | 'honorific-prefix'
  | 'honorific-suffix'
  | 'name'
  | 'name-family'
  | 'name-given'
  | 'name-middle'
  | 'name-middle-initial'
  | 'name-prefix'
  | 'name-suffix'
  | 'new-password'
  | 'nickname'
  | 'on'
  | 'one-time-code'
  | 'organization'
  | 'organization-title'
  | 'password'
  | 'password-new'
  | 'postal-address'
  | 'postal-address-country'
  | 'postal-address-extended'
  | 'postal-address-extended-postal-code'
  | 'postal-address-locality'
  | 'postal-address-region'
  | 'postal-code'
  | 'street-address'
  | 'sms-otp'
  | 'tel'
  | 'tel-country-code'
  | 'tel-national'
  | 'tel-device'
  | 'url'
  | 'username'
  | 'username-new'
  | 'off'
);

type IDRef = string;

/*
type SyntheticEvent<out T> = Readonly<{
  ...T,
  bubbles: ?boolean,
  cancelable: ?boolean,
  currentTarget: ?StrictEventTarget,
  defaultPrevented: ?boolean,
  eventPhase: ?number,
  preventDefault: () => void,
  stopPropagation: () => void,
  isTrusted: ?boolean,
  srcEvent: T,
  target: ?StrictEventTarget,
  timeStamp: number,
  type: ?string,
}>;
*/

export type StrictReactDOMProps = Readonly<{
  ...ReactStrictDOMDataProps,

  // ARIA props
  'aria-activedescendant'?: ?IDRef,
  'aria-atomic'?: ?boolean,
  'aria-autocomplete'?: ?('none' | 'inline' | 'list' | 'both'),
  'aria-busy'?: ?boolean,
  'aria-checked'?: ?(boolean | 'mixed'),
  'aria-colcount'?: ?number,
  'aria-colindex'?: ?number,
  'aria-colindextext'?: ?Stringish,
  'aria-colspan'?: ?number,
  'aria-controls'?: ?IDRef,
  'aria-current'?: ?(boolean | 'page' | 'step' | 'location' | 'date' | 'time'),
  'aria-describedby'?: ?IDRef,
  'aria-description'?: ?Stringish,
  'aria-details'?: ?IDRef,
  'aria-disabled'?: ?boolean,
  'aria-errormessage'?: ?IDRef,
  'aria-expanded'?: ?boolean,
  'aria-flowto'?: ?IDRef,
  'aria-haspopup'?: ?('menu' | 'listbox' | 'tree' | 'grid' | 'dialog'),
  'aria-hidden'?: ?boolean,
  'aria-invalid'?: ?(boolean | 'grammar' | 'spelling'),
  'aria-keyshortcuts'?: ?string,
  'aria-label'?: ?Stringish,
  'aria-labelledby'?: ?IDRef,
  'aria-level'?: ?number,
  'aria-live'?: ?('off' | 'assertive' | 'polite'),
  'aria-modal'?: ?boolean,
  'aria-multiline'?: ?boolean,
  'aria-multiselectable'?: ?boolean,
  'aria-orientation'?: ?('horizontal' | 'vertical'),
  'aria-owns'?: ?IDRef,
  'aria-placeholder'?: ?Stringish,
  'aria-posinset'?: ?number,
  'aria-readonly'?: ?boolean,
  'aria-pressed'?: ?(boolean | 'mixed'),
  'aria-required'?: ?boolean,
  'aria-roledescription'?: ?Stringish,
  'aria-rowcount'?: ?number,
  'aria-rowindex'?: ?number,
  'aria-rowindextext'?: ?Stringish,
  'aria-rowspan'?: ?number,
  'aria-selected'?: ?boolean,
  'aria-setsize'?: ?number,
  'aria-sort'?: ?('none' | 'ascending' | 'descending' | 'other'),
  'aria-valuemax'?: ?number,
  'aria-valuemin'?: ?number,
  'aria-valuenow'?: ?number,
  'aria-valuetext'?: ?Stringish,

  // Event props
  onAuxClick?: StrictOpaqueEventHandler,
  onBlur?: StrictOpaqueEventHandler,
  onClick?: (event: StrictClickEvent) => void,
  onContextMenu?: StrictOpaqueEventHandler,
  onCopy?: StrictOpaqueEventHandler,
  onCut?: StrictOpaqueEventHandler,
  onFocus?: StrictOpaqueEventHandler,
  onFocusIn?: StrictOpaqueEventHandler,
  onFocusOut?: StrictOpaqueEventHandler,
  onFullscreenChange?: StrictOpaqueEventHandler,
  onFullscreenError?: StrictOpaqueEventHandler,
  onGotPointerCapture?: StrictOpaqueEventHandler,
  onKeyDown?: (event: StrictKeyEvent) => void,
  onKeyUp?: (event: StrictKeyEvent) => void,
  onLostPointerCapture?: StrictOpaqueEventHandler,
  onPaste?: StrictOpaqueEventHandler,
  onPointerCancel?: StrictOpaqueEventHandler,
  onPointerDown?: StrictOpaqueEventHandler,
  onPointerEnter?: StrictOpaqueEventHandler,
  onPointerLeave?: StrictOpaqueEventHandler,
  onPointerMove?: StrictOpaqueEventHandler,
  onPointerOut?: StrictOpaqueEventHandler,
  onPointerOver?: StrictOpaqueEventHandler,
  onPointerUp?: StrictOpaqueEventHandler,
  onScroll?: StrictOpaqueEventHandler,
  onWheel?: StrictOpaqueEventHandler,
  onMouseDown?: StrictOpaqueEventHandler,
  onMouseEnter?: StrictOpaqueEventHandler,
  onMouseLeave?: StrictOpaqueEventHandler,
  onMouseMove?: StrictOpaqueEventHandler,
  onMouseOut?: StrictOpaqueEventHandler,
  onMouseOver?: StrictOpaqueEventHandler,
  onMouseUp?: StrictOpaqueEventHandler,
  onTouchCancel?: StrictOpaqueEventHandler,
  onTouchStart?: StrictOpaqueEventHandler,
  onTouchEnd?: StrictOpaqueEventHandler,
  onTouchMove?: StrictOpaqueEventHandler,

  // Other
  autoCapitalize?: ?('none' | 'sentences' | 'words' | 'characters'),
  autoFocus?: ?boolean,
  children?: React.Node,
  'data-layoutconformance'?: ?('classic' | 'strict'),
  'data-testid'?: ?string,
  dir?: ?('auto' | 'ltr' | 'rtl'),
  elementTiming?: ?string,
  enterKeyHint?: ?(
    | 'enter'
    | 'done'
    | 'go'
    | 'next'
    | 'previous'
    | 'search'
    | 'send'
  ),
  hidden?: ?(true | 'hidden' | 'until-found'),
  id?: ?string,
  inert?: ?boolean,
  inputMode?: ?(
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search'
  ),
  lang?: ?string,
  role?: ?AriaRole,
  spellCheck?: ?boolean,
  style?: ?Styles,
  suppressHydrationWarning?: ?boolean,
  tabIndex?: ?(0 | -1)
}>;
