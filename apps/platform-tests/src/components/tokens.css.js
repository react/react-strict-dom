/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { StyleVars } from 'react-strict-dom';

import { css } from 'react-strict-dom';

export const tokens: StyleVars<
  Readonly<{
    '--square-color': string,
    textColor: string,
    inputColor: string,
    inputPlaceholderColor: string
  }>
> = css.defineVars({
  // The '--' prefix gives the variable a fixed name
  '--square-color': 'red',
  textColor: {
    default: 'darkred',
    '@media (prefers-color-scheme: dark)': 'lightred'
  },
  inputColor: 'red',
  inputPlaceholderColor: 'pink'
});

export const themeColors: StyleVars<
  Readonly<{
    primary100: string,
    primary200: string
  }>
> = css.defineVars({
  primary100: 'black',
  primary200: 'white'
});

export const systemColors: StyleVars<
  Readonly<{
    squareColor: string,
    outlineColor: string,
    lightDarkColor: string
  }>
> = css.defineVars({
  squareColor: themeColors.primary100,
  outlineColor: themeColors.primary200,
  lightDarkColor: 'light-dark(rgb(255, 200, 0), rgb(0, 0, 150))'
});
