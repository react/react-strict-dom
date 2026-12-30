/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

describe('css.create()', () => {
  test('undefined values do not override earlier styles', () => {
    const { dynamic, root } = css.create({
      root: {
        color: 'red',
        '::placeholder': { color: 'red' }
      },
      dynamic: (color) => ({
        color,
        '::placeholder': { color }
      })
    });

    const getStyleProps = (style) => {
      let element;
      act(() => {
        element = create(<html.input style={style} />);
      });
      const props = element.toJSON().props;
      return {
        className: props.className,
        placeholderTextColor: props.placeholderTextColor,
        style: props.style ?? {}
      };
    };

    for (const style of [root, dynamic('red')]) {
      expect(getStyleProps([style, dynamic(undefined)])).toEqual(
        getStyleProps(style)
      );
    }
  });
});
