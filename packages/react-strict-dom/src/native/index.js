/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow
 */

import typeof * as TStyleX from '@stylexjs/stylex';

import * as React from 'react';
import * as compat from './compat';
import * as html from './html';
import * as _css from './css';
import * as ReactNative from './react-native';
import {
  extendCustomProperties,
  ProvideElementContext,
  useElementContext
} from './modules/ContextElement';

type ProviderValue = Readonly<{ [key: string]: string | number }>;

type ThemeProviderProps = Readonly<{
  children: React.Node,
  customProperties: ProviderValue
}>;

type ViewportProviderProps = Readonly<{
  children: React.Node,
  viewportWidth: number
}>;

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

function ThemeProvider(props: ThemeProviderProps): React.Node {
  const { children, customProperties } = props;
  const { customProperties: inheritedCustomProperties } = useElementContext();

  return (
    <ProvideElementContext
      children={children}
      customProperties={
        customProperties
          ? extendCustomProperties(inheritedCustomProperties, customProperties)
          : null
      }
    />
  );
}

function ViewportProvider(props: ViewportProviderProps): React.Node {
  const { children, viewportWidth: logicalViewportWidth } = props;
  const { width: viewportWidth } = ReactNative.useWindowDimensions();

  return (
    <ProvideElementContext
      children={children}
      viewportScale={viewportWidth / logicalViewportWidth}
    />
  );
}

function useViewportScale(): Readonly<{ scale: number }> {
  const { viewportScale } = useElementContext();
  return React.useMemo(() => ({ scale: viewportScale }), [viewportScale]);
}

const contexts = {
  ThemeProvider: ThemeProvider as typeof ThemeProvider,
  ViewportProvider: ViewportProvider as typeof ViewportProvider
};

// Export using StyleX types as the shim has divergent types internally.
const css: TStyleX = _css as $FlowFixMe;

export {
  compat,
  contexts,
  css,
  html,
  useViewportScale as useViewportScale_DO_NOT_USE
};
