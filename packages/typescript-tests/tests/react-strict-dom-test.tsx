/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import type {
  StaticStyles,
  StrictChangeEvent,
  StrictClickEvent,
  Styles,
  StylesWithout,
  StyleTheme,
  StyleVars
} from 'react-strict-dom';

const tokens = css.defineVars({ color: 'red', size: 10 });
const theme = css.createTheme(tokens, { color: 'blue' });

const styles = css.create({
  root: {
    color: { default: tokens.color, ':hover': 'green' },
    padding: 10
  },
  dynamic: (opacity: number) => ({ opacity })
});

/**
 * Elements
 */

export const element = (
  <html.div
    data-testid="id"
    onClick={(event: StrictClickEvent) => event.preventDefault()}
    role="button"
    style={[theme, styles.root, styles.dynamic(1), null, false && styles.root]}
    tabIndex={0}
  >
    text
    <html.input
      onChange={(event) => event.target.value.toUpperCase()}
      ref={React.useRef<HTMLInputElement>(null)}
      type="text"
    />
    <html.img alt="" onLoad={(event) => event.target.naturalWidth} src="" />
    <html.label for="id" ref={(node: HTMLLabelElement | null) => {}} />
  </html.div>
);

// @ts-expect-error - invalid role
export const invalidRole = <html.div role="invalid" />;

// @ts-expect-error - unsupported prop
export const invalidProp = <html.div className="invalid" />;

// @ts-expect-error - unsupported style
export const invalidStyle = <html.div style={{ color: 1 }} />;

export const invalidRef = (
  // @ts-expect-error - a ref for a different element
  <html.input ref={React.useRef<HTMLImageElement>(null)} />
);

export const invalidArgument = styles.dynamic(
  // @ts-expect-error - not a number
  '1'
);

export const invalidEvent = (event: StrictChangeEvent) => {
  // @ts-expect-error - the value is a string
  const value: number = event.target.value;
  return value;
};

/**
 * Style types
 */

type Tokens = Readonly<{ color: string }>;

export type AnyStyles = Styles;
export type AnyStaticStyles = StaticStyles;
export type ColorStyles = Styles<{ color?: string }>;
export type StylesWithoutColor = StylesWithout<{ color: string }>;
export type Vars = StyleVars<Tokens>;
export type Theme = StyleTheme<StyleVars<Tokens>>;

// @ts-expect-error - not an object
export type InvalidStyles = Styles<string>;
// @ts-expect-error - not an object
export type InvalidStylesWithout = StylesWithout<string>;
// @ts-expect-error - not an object
export type InvalidVars = StyleVars<string>;
// @ts-expect-error - not a group of variables
export type InvalidTheme = StyleTheme<string>;

export function Component({ style }: { style?: Styles }) {
  return <html.div style={[styles.root, style]} />;
}

export const component = <Component style={styles.root} />;
