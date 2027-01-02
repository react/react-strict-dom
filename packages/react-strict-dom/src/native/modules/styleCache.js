/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { CustomProperties, Style, Styles } from '../../types/styles';

import { CSSTransformValue } from '../css/CSSTransformValue';
import { CURRENT_COLOR } from '../css/processStyle';
import { ACTIVE, FOCUS, HOVER } from './pseudoStates';
import { extractStyleThemes } from './extractStyleThemes';
import { getVariablesVersion } from '../css';
import { isStaticStyle } from '../css/staticStyles';

/**
 * Elements that have the same styles from 'css.create' share the result of
 * resolving them. The result also depends on where the element is, such as the
 * styles that it inherits, so a few results are kept for each list of styles.
 */
const MAX_RESULTS = 4;

/**
 * Everything that can change the result. A value is null if the styles don't
 * depend on it.
 */
export type StyleInputs = Readonly<{
  customProperties: ?CustomProperties,
  environment: ?interface {},
  flags: number,
  inheritedStyles: ?Style,
  // The options of each type of element are a constant
  options: interface {},
  viewportScale: number
}>;

function isPlainObject(value: interface {}): boolean {
  return Object.getPrototypeOf(value) === Object.prototype;
}

/**
 * True if the value can be different for another screen size, font scale, color
 * scheme, or motion preference.
 */
function dependsOnEnvironment(value: unknown): boolean {
  if (typeof value === 'string') {
    // These are parsed after the condition that they belong to is resolved
    return value.includes('calc(');
  }
  if (
    value == null ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    value instanceof CSSTransformValue
  ) {
    return false;
  }
  if (!isPlainObject(value)) {
    // Lengths, and values with variables or light-dark()
    return true;
  }
  return Object.keys(value).some(
    (key) => key.startsWith('@media') || dependsOnEnvironment(value[key])
  );
}

/**
 * True if the value can be different for another parent
 */
function dependsOnParent(property: string, value: unknown): boolean {
  return (
    (value != null && typeof value === 'object') ||
    value === 'inherit' ||
    value === 'unset' ||
    value === CURRENT_COLOR ||
    property === 'colorScheme'
  );
}

function getPseudoStates(value: { readonly [key: string]: unknown }): number {
  return (
    (value[':active'] !== undefined ? ACTIVE : 0) |
    (value[':focus'] !== undefined ? FOCUS : 0) |
    (value[':hover'] !== undefined ? HOVER : 0)
  );
}

export class StyleEntry<Result> {
  readonly style: Style;
  readonly theme: ?CustomProperties;
  // The pseudo-states that are used by the styles
  readonly pseudoStates: number;
  readonly isStatic: boolean;
  // These are only known if the result can be cached
  readonly hasMotion: boolean;
  readonly usesEnvironment: boolean;
  readonly usesParent: boolean;
  _results: ?Array<{ inputs: StyleInputs, result: Result, version: number }> =
    null;

  constructor(styles: ReadonlyArray<?Styles | Style>, isStatic: boolean) {
    const [style, theme] = extractStyleThemes(styles as $FlowFixMe);
    this.isStatic = isStatic;
    this.style = style;
    this.theme = theme;

    let hasMotion = false;
    let pseudoStates = 0;
    let usesEnvironment = false;
    let usesParent = false;
    for (const property in style) {
      const value = style[property];
      if (value != null && typeof value === 'object') {
        pseudoStates |= getPseudoStates(value as $FlowFixMe);
      }
      if (isStatic) {
        hasMotion ||= /^(animation|transition)/.test(property);
        // The styles in keyframes are resolved later
        usesEnvironment ||=
          property === 'animationName' || dependsOnEnvironment(value);
        usesParent ||= dependsOnParent(property, value);
      }
    }
    this.pseudoStates = pseudoStates;
    this.hasMotion = hasMotion || !isStatic;
    this.usesEnvironment = usesEnvironment || !isStatic;
    this.usesParent = usesParent || !isStatic;
  }

  getResult(inputs: StyleInputs): ?Result {
    const version = getVariablesVersion();
    for (const item of this._results ?? []) {
      if (
        item.version === version &&
        item.inputs.flags === inputs.flags &&
        item.inputs.options === inputs.options &&
        item.inputs.inheritedStyles === inputs.inheritedStyles &&
        item.inputs.customProperties === inputs.customProperties &&
        item.inputs.environment === inputs.environment &&
        item.inputs.viewportScale === inputs.viewportScale
      ) {
        return item.result;
      }
    }
    return null;
  }

  setResult(inputs: StyleInputs, result: Result): void {
    const results = this._results ?? [];
    results.unshift({ inputs, result, version: getVariablesVersion() });
    if (results.length > MAX_RESULTS) {
      results.pop();
    }
    this._results = results;
  }
}

/**
 * Finds the entry for a list of styles, by following one style at a time
 */
class StyleNode<Result> {
  _entry: ?StyleEntry<Result> = null;
  readonly _nextNodes: WeakMap<interface {}, StyleNode<Result>> = new WeakMap();
  readonly _styles: ReadonlyArray<Style>;

  constructor(styles: ReadonlyArray<Style>) {
    this._styles = styles;
  }

  getEntry(): StyleEntry<Result> {
    const entry = this._entry ?? new StyleEntry<Result>(this._styles, true);
    this._entry = entry;
    return entry;
  }

  // Returns null if the result can't be cached. The styles that are returned by
  // functions are new objects each time.
  // Flow can't describe a recursive array of styles and themes.
  getNext(style: $FlowFixMe): ?StyleNode<Result> {
    if (style == null || typeof style !== 'object') {
      return this;
    }
    if (Array.isArray(style)) {
      let node: ?StyleNode<Result> = this;
      for (let i = 0; i < style.length && node != null; i++) {
        node = node.getNext(style[i]);
      }
      return node;
    }
    let nextNode = this._nextNodes.get(style);
    if (nextNode == null && isStaticStyle(style)) {
      nextNode = new StyleNode<Result>([...this._styles, style]);
      this._nextNodes.set(style, nextNode);
    }
    return nextNode;
  }
}

export class StyleCache<Result> {
  readonly _root: StyleNode<Result> = new StyleNode([]);

  getEntry(defaultStyle: ?Styles, style: ?Styles): StyleEntry<Result> {
    const node = this._root.getNext(defaultStyle)?.getNext(style);
    return node != null
      ? node.getEntry()
      : new StyleEntry([defaultStyle, style], false);
  }
}
