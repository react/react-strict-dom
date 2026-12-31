/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { ScrollView, Text } from 'react-native';
import type { ScrollViewProps, TextProps } from 'react-native';
import { compat, contexts, css } from 'react-strict-dom';

const styles = css.create({ root: { color: 'red' } });

export const text = (
  <compat.native
    aria-label="label"
    as="span"
    ref={React.useRef<HTMLSpanElement>(null)}
    style={styles.root}
  >
    {(nativeProps: TextProps) => <Text {...nativeProps} />}
  </compat.native>
);

export const scrollView = (
  <compat.native styleProps={{ contentContainerStyle: styles.root }}>
    {(nativeProps: ScrollViewProps) => <ScrollView {...nativeProps} />}
  </compat.native>
);

export const providers = (
  <contexts.ThemeProvider customProperties={{ color: 'red' }}>
    <contexts.ViewportProvider viewportWidth={320}>
      text
    </contexts.ViewportProvider>
  </contexts.ThemeProvider>
);

export const invalidChildren = (
  // @ts-expect-error - not a function
  <compat.native>text</compat.native>
);

export const invalidAs = (
  // @ts-expect-error - unsupported element
  <compat.native as="video">{() => null}</compat.native>
);
