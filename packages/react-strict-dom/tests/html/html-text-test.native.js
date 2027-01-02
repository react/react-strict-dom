/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import * as ReactNative from 'react-native';
import { css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

const { Platform, unstable_TextAncestorContext: TextAncestorContext } =
  ReactNative;

const styles = css.create({
  transition: { color: 'red', transitionDuration: '1s' },
  userSelect: { userSelect: 'none' },
  verticalAlign: { verticalAlign: 'top' }
});

function render(element) {
  let root;
  act(() => {
    root = create(element, { createNodeMock: () => ({}) });
  });
  return root.toJSON();
}

// React Native's Text is a component around its native component. The native
// component is used directly if Text would only give it some default props.
describe('native text', () => {
  const { OS } = Platform;
  afterEach(() => {
    Platform.OS = OS;
  });

  test.each([
    ['no children', <html.span />],
    ['a string', <html.span>text</html.span>],
    ['strings', <html.span>text {1}</html.span>],
    ['<br>', <html.br />],
    ['pointer events', <html.span onPointerDown={() => {}}>text</html.span>]
  ])('is used for %s', (_, element) => {
    const { props, type } = render(element);
    expect(type).toBe('NativeText');
    expect(props).toMatchObject({
      allowFontScaling: true,
      ellipsizeMode: 'tail'
    });
  });

  // Text can't be selectable on Android if it has an ellipsis
  test.each([
    ['android', 'Text'],
    ['ios', 'NativeText']
  ])('with lineClamp on %s', (platform, type) => {
    Platform.OS = platform;
    const { lineClamp } = css.create({ lineClamp: { lineClamp: 2 } });
    const element = <html.span style={lineClamp}>text</html.span>;
    expect(render(element)).toMatchObject({
      props: { numberOfLines: 2 },
      type
    });
  });

  test.each([
    ['elements', <html.span children={<html.b>text</html.b>} />],
    ['onClick', <html.span onClick={() => {}}>text</html.span>],
    ['href', <html.a href="https://example.com">text</html.a>],
    ['a ref', <html.span ref={React.createRef()}>text</html.span>],
    ['userSelect', <html.span style={styles.userSelect}>text</html.span>],
    ['verticalAlign', <html.span style={styles.verticalAlign}>text</html.span>]
  ])('is not used for %s', (_, element) => {
    expect(render(element).type).toBe('Text');
  });

  test('is not used for transitions', () => {
    const element = <html.span style={styles.transition}>text</html.span>;
    expect(render(element).type).toBe('Animated.Text');
  });

  test('is not used within other text', () => {
    const element = (
      <TextAncestorContext.Provider value={true}>
        <html.span>text</html.span>
      </TextAncestorContext.Provider>
    );
    expect(render(element).type).toBe('Text');
  });

  test.each([
    ['ios', true],
    ['android', false],
    ['windows', undefined]
  ])('has the same "accessible" default as Text on %s', (platform, value) => {
    Platform.OS = platform;
    expect(render(<html.span>text</html.span>).props.accessible).toBe(value);
  });

  test('is disabled if "aria-disabled" is set', () => {
    const element = <html.span aria-disabled={true}>text</html.span>;
    expect(render(element).props.disabled).toBe(true);
  });
});
