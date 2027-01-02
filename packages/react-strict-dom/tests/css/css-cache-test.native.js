/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { compat, contexts, css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

function render(element) {
  let root;
  act(() => {
    root = create(element, { createNodeMock: () => ({}) });
  });
  return root;
}

// The style of each native element with a given 'data-testid'
function getStyles(root, testID) {
  return root.root
    .findAll(
      ({ props, type }) => typeof type === 'string' && props.testID === testID
    )
    .map(({ props }) => props.style);
}

const tokens = css.defineVars({ size: '1em', color: 'red' });
const themes = [1, 2, 3, 4, 5, 6].map((n) =>
  css.createTheme(tokens, { color: `#00000${n}`, size: `${n}em` })
);
const styles = css.create({
  box: { padding: 10, width: 100 },
  boxOverride: { width: 200 },
  currentColor: { borderColor: 'currentcolor' },
  em: { width: '2em' },
  flex: { display: 'flex' },
  fontSize: (fontSize) => ({ fontSize }),
  hover: { opacity: { default: 1, ':hover': 0.5 } },
  inherit: { color: 'inherit' },
  lightDark: { backgroundColor: 'light-dark(white, black)' },
  text: { color: 'green', fontSize: 20 },
  themed: { color: tokens.color, width: tokens.size }
});

describe('styles that are shared by elements', () => {
  describe('are resolved for each parent', () => {
    // More parents than the number of results that are kept for a style
    const sizes = [10, 20, 30, 40, 50, 60];

    test.each(['div', 'img', 'input', 'span'])('<%s>', (tagName) => {
      const Element = html[tagName];
      const root = render(
        sizes.map((size) => (
          <html.div key={size} style={styles.fontSize(size)}>
            <Element data-testid="a" style={styles.em} />
          </html.div>
        ))
      );
      const expected = sizes.map((size) => size * 2);
      expect(getStyles(root, 'a').map((s) => s.width)).toEqual(expected);

      // and when they render again
      act(() => {
        root.update(
          sizes.map((size) => (
            <html.div key={size} style={styles.fontSize(size + 1)}>
              <Element data-testid="a" style={styles.em} />
            </html.div>
          ))
        );
      });
      expect(getStyles(root, 'a').map((s) => s.width)).toEqual(
        sizes.map((size) => (size + 1) * 2)
      );
    });

    test('themes', () => {
      const root = render(
        themes.map((theme, i) => (
          <html.div key={i} style={theme}>
            <html.span data-testid="a" style={styles.themed} />
          </html.div>
        ))
      );
      expect(
        getStyles(root, 'a').map(({ color, width }) => [color, width])
      ).toEqual(themes.map((_, i) => [`#00000${i + 1}`, (i + 1) * 16]));
    });

    test('a theme within the same styles', () => {
      const root = render(
        <>
          <html.span data-testid="a" style={[themes[0], styles.themed]} />
          <html.div style={themes[1]}>
            <html.span data-testid="a" style={[themes[0], styles.themed]} />
            <html.span data-testid="a" style={styles.themed} />
          </html.div>
        </>
      );
      expect(getStyles(root, 'a').map((s) => s.color)).toEqual([
        '#000001',
        '#000001',
        '#000002'
      ]);
    });

    test('inherited colors', () => {
      const root = render(
        ['red', 'blue'].map((color) => (
          <contexts.ThemeProvider
            customProperties={{ '--inherited': color }}
            key={color}
          >
            <html.div
              style={css.create({ a: { color: 'var(--inherited)' } }).a}
            >
              <html.div data-testid="a" style={styles.currentColor} />
              <html.span data-testid="b" style={styles.inherit} />
              <html.span data-testid="b" />
            </html.div>
          </contexts.ThemeProvider>
        ))
      );
      expect(getStyles(root, 'a').map((s) => s.borderColor)).toEqual([
        'red',
        'blue'
      ]);
      expect(getStyles(root, 'b').map((s) => s.color)).toEqual([
        'red',
        'red',
        'blue',
        'blue'
      ]);
    });

    test('color schemes', () => {
      const { dark, light } = css.create({
        dark: { colorScheme: 'dark' },
        light: { colorScheme: 'light' }
      });
      const root = render(
        [light, dark].map((style, i) => (
          <html.div key={i} style={style}>
            <html.div data-testid="a" style={styles.lightDark} />
          </html.div>
        ))
      );
      expect(getStyles(root, 'a').map((s) => s.backgroundColor)).toEqual([
        'white',
        'black'
      ]);
    });

    test('flex containers', () => {
      const root = render(
        [null, styles.flex].map((style, i) => (
          <html.div key={i} style={style}>
            <html.div data-testid="a" style={styles.box} />
          </html.div>
        ))
      );
      const [a, b] = getStyles(root, 'a');
      expect(a.flexShrink).toBe(undefined);
      expect(b.flexShrink).toBe(1);
    });

    test('viewport scales', () => {
      const root = render(
        <>
          <html.div data-testid="a" style={styles.box} />
          <contexts.ViewportProvider viewportWidth={375}>
            <html.div data-testid="a" style={styles.box} />
          </contexts.ViewportProvider>
        </>
      );
      const [a, b] = getStyles(root, 'a');
      expect(a.width).toBe(100);
      expect(b.width).not.toBe(100);
    });
  });

  test('are resolved for the props of each element', () => {
    const root = render(
      <>
        <html.div data-testid="a" style={styles.box} />
        <html.div data-testid="a" hidden={true} style={styles.box} />
        <html.div data-testid="a" dir="rtl" style={styles.box} />
        <html.div data-testid="a" style={styles.box} />
      </>
    );
    const [a, b, c, d] = getStyles(root, 'a');
    expect(b.display).toBe('none');
    expect(c.direction).toBe('rtl');
    expect(a).toEqual(d);
    expect(a.direction).toBe(undefined);
    expect(a.display).not.toBe('none');
  });

  test('are resolved for the pseudo-states of each element', () => {
    const root = render(
      <>
        <html.div data-testid="a" style={styles.hover} />
        <html.div data-testid="a" style={styles.hover} />
      </>
    );
    const getOpacity = () => getStyles(root, 'a').map((s) => s.opacity);
    const [first] = root.root.findAll(
      ({ props, type }) => typeof type === 'string' && props.testID === 'a'
    );
    act(() => {
      first.props.onMouseEnter();
    });
    expect(getOpacity()).toEqual([0.5, 1]);
    act(() => {
      first.props.onMouseLeave();
    });
    expect(getOpacity()).toEqual([1, 1]);
  });

  test('are resolved in order', () => {
    const root = render(
      [
        [styles.box, styles.boxOverride],
        [styles.boxOverride, styles.box],
        [
          [styles.boxOverride, null],
          [false, [styles.box]]
        ],
        styles.box,
        [styles.box, { width: 300 }]
      ].map((style, i) => <html.div data-testid="a" key={i} style={style} />)
    );
    expect(getStyles(root, 'a').map((s) => s.width)).toEqual([
      200, 100, 100, 100, 300
    ]);
  });

  test('use variables that are defined later', () => {
    const { a } = css.create({ a: { color: 'var(--defined-later, red)' } });
    const element = <html.span data-testid="a" style={a} />;
    const root = render(element);
    expect(getStyles(root, 'a')[0].color).toBe('red');
    css.defineVars({ '--defined-later': 'blue' });
    act(() => {
      root.update(React.cloneElement(element));
    });
    expect(getStyles(root, 'a')[0].color).toBe('blue');
  });

  test('are the same object for React Native', () => {
    const renderElements = () =>
      [1, 2].map((key) => (
        <html.div key={key} style={styles.text}>
          <html.div data-testid="a" style={[styles.box, styles.em]} />
          <html.span data-testid="b" style={[styles.box, styles.em]} />
          <html.img data-testid="c" height={10} style={styles.box} width={20} />
        </html.div>
      ));
    const root = render(renderElements());
    const ids = ['a', 'b', 'c'];
    const before = ids.map((id) => getStyles(root, id));
    before.forEach(([a, b]) => {
      expect(a).toBe(b);
    });
    act(() => {
      root.update(renderElements());
    });
    ids.forEach((id, i) => {
      expect(getStyles(root, id)[0]).toBe(before[i][0]);
    });
  });

  test('cannot be changed by custom components', () => {
    let style;
    render(
      <compat.native style={styles.box}>
        {(nativeProps) => {
          style = nativeProps.style;
          return null;
        }}
      </compat.native>
    );
    expect(Object.isFrozen(style)).toBe(true);
  });
});
