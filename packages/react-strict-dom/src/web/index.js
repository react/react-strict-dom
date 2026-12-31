/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import * as html from './html';
import * as css from '@stylexjs/stylex';

export type {
  StaticStyles,
  StyleXStyles as Styles,
  StyleXStylesWithout as StylesWithout,
  Theme as StyleTheme,
  Types as StyleTypes,
  VarGroup as StyleVars
} from '@stylexjs/stylex';
export type {
  StrictChangeEvent,
  StrictClickEvent,
  StrictImageErrorEvent,
  StrictImageLoadEvent,
  StrictInputEvent,
  StrictKeyEvent,
  StrictOpaqueEventHandler
} from '../types/StrictReactDOMEvents';

export { css, html };
