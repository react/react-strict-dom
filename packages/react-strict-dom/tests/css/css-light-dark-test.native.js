/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

describe('css light-dark()', () => {
  const ReactNative = require('../../src/native/react-native');

  beforeEach(() => {
    jest.spyOn(console, 'error');
    jest.spyOn(console, 'warn');
    console.error.mockImplementation(() => {});
    console.warn.mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => {
      ReactNative.Appearance.setColorScheme('light');
    });
    console.error.mockRestore();
    console.warn.mockRestore();
  });

  const vars = css.defineVars({
    color: 'light-dark(rgb(0, 0, 0), rgba(255, 255, 255, 0.5))',
    nested: 'light-dark(var(--missing, red), light-dark(blue, green))',
    responsive: {
      default: 'light-dark(red, green)',
      '@media (min-width: 9999px)': 'blue'
    },
    shadow: '0 1px 2px light-dark(hsl(0, 0%, 90%), black)',
    systemColor: {
      default: 'blue',
      '@media (prefers-color-scheme: dark)': 'green'
    }
  });
  const aliases = css.defineVars({
    color: vars.color,
    mixed: `light-dark(red, ${vars.color})`
  });
  const LIGHT = 'rgb(0, 0, 0)';
  const DARK = 'rgba(255, 255, 255, 0.5)';

  const styles = css.create({
    background: { backgroundColor: vars.color },
    color: { color: vars.color },
    dark: { colorScheme: 'dark' },
    inherit: { colorScheme: 'inherit' },
    light: { colorScheme: 'light' },
    lightDark: { colorScheme: 'light dark' },
    normal: { colorScheme: 'normal' },
    onlyDark: { colorScheme: 'only dark' }
  });

  const setColorScheme = (colorScheme) => {
    act(() => {
      ReactNative.Appearance.setColorScheme(colorScheme);
    });
  };

  const render = (element) => {
    let root;
    act(() => {
      root = create(element);
    });
    return root;
  };

  const getStyle = (root, testID = 'test') =>
    root.root.find(
      (node) => typeof node.type === 'string' && node.props.testID === testID
    ).props.style;

  const renderStyle = (style) =>
    getStyle(render(<html.span data-testid="test" style={style} />));

  test('resolves to the color scheme of the app', () => {
    const localStyles = css.create({
      root: {
        backgroundColor: aliases.mixed,
        borderColor: vars.nested,
        boxShadow: vars.shadow,
        color: aliases.color,
        outlineColor: vars.responsive
      }
    });
    const root = render(
      <html.span data-testid="test" style={localStyles.root} />
    );
    expect(getStyle(root)).toMatchObject({
      backgroundColor: 'red',
      borderColor: 'red',
      boxShadow: '0 1px 2px hsl(0, 0%, 90%)',
      color: LIGHT,
      outlineColor: 'red'
    });
    setColorScheme('dark');
    expect(getStyle(root)).toMatchObject({
      backgroundColor: DARK,
      borderColor: 'green',
      boxShadow: '0 1px 2px black',
      color: DARK,
      outlineColor: 'green'
    });
  });

  test('resolves in css.create and css.createTheme', () => {
    const localStyles = css.create({
      root: {
        backgroundColor: {
          default: 'light-dark(red, green)',
          ':hover': 'blue'
        },
        borderColor: 'light-dark(rgb(1, 1, 1), currentcolor)',
        textShadow: '1px 2px 3px light-dark(white, black)'
      },
      input: {
        '::placeholder': { color: 'light-dark(gray, silver)' }
      }
    });
    const theme = css.createTheme(vars, {
      color: 'light-dark(navy, skyblue)'
    });
    const element = (
      <>
        <html.span
          data-testid="test"
          style={[theme, styles.color, localStyles.root]}
        />
        <html.input data-testid="input" style={localStyles.input} />
      </>
    );
    const root = render(element);
    const getPlaceholderColor = () =>
      root.root.findByType(ReactNative.TextInput).props.placeholderTextColor;

    expect(getStyle(root)).toMatchObject({
      backgroundColor: 'red',
      borderColor: 'rgb(1, 1, 1)',
      color: 'navy',
      textShadowColor: 'white'
    });
    expect(getPlaceholderColor()).toBe('gray');
    setColorScheme('dark');
    expect(getStyle(root)).toMatchObject({
      backgroundColor: 'green',
      borderColor: 'skyblue',
      color: 'skyblue',
      textShadowColor: 'black'
    });
    expect(getPlaceholderColor()).toBe('silver');
  });

  test('ignores invalid values', () => {
    const localStyles = css.create({
      one: { color: 'light-dark(red)' },
      three: { color: 'light-dark(red, green, blue)' },
      // Both values must be valid, even if only one is used
      missing: { color: 'light-dark(red, var(--missing))' }
    });
    expect(renderStyle(localStyles.one).color).toBe(undefined);
    expect(renderStyle(localStyles.three).color).toBe(undefined);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('invalid value "light-dark(red)"')
    );
    expect(renderStyle(localStyles.missing).color).toBe(undefined);
  });

  test('resolves to the "colorScheme" of the element', () => {
    expect(renderStyle([styles.color, styles.dark]).color).toBe(DARK);
    expect(renderStyle([styles.color, styles.onlyDark]).color).toBe(DARK);
    expect(renderStyle([styles.color, styles.light]).color).toBe(LIGHT);
    expect(renderStyle([styles.color, styles.lightDark]).color).toBe(LIGHT);
    setColorScheme('dark');
    expect(renderStyle([styles.color, styles.light]).color).toBe(LIGHT);
    expect(renderStyle([styles.color, styles.lightDark]).color).toBe(DARK);
    expect(renderStyle([styles.color, styles.normal]).color).toBe(DARK);
  });

  test('resolves "colorScheme" that depends on other values', () => {
    const schemeVars = css.defineVars({
      scheme: { default: 'dark', '@media (min-width: 9999px)': 'light' }
    });
    const localStyles = css.create({
      media: {
        colorScheme: {
          default: 'dark',
          '@media (prefers-color-scheme: dark)': 'light'
        }
      },
      variable: { colorScheme: schemeVars.scheme }
    });
    expect(renderStyle([styles.color, localStyles.media]).color).toBe(DARK);
    expect(renderStyle([styles.color, localStyles.variable]).color).toBe(DARK);
    setColorScheme('dark');
    expect(renderStyle([styles.color, localStyles.media]).color).toBe(LIGHT);
  });

  test('"colorScheme" is inherited', () => {
    const getElement = (style) => (
      <html.div style={style}>
        <html.div>
          <html.span data-testid="test" style={styles.color} />
          <html.img
            data-testid="inherit"
            style={[styles.background, styles.inherit]}
          />
        </html.div>
        <html.div style={styles.light}>
          <html.div data-testid="light" style={styles.background} />
        </html.div>
        <html.span style={styles.lightDark}>
          <html.span data-testid="lightDark" style={styles.color} />
        </html.span>
      </html.div>
    );
    const root = render(getElement(styles.dark));
    expect(getStyle(root).color).toBe(DARK);
    expect(getStyle(root, 'inherit').backgroundColor).toBe(DARK);
    expect(getStyle(root, 'light').backgroundColor).toBe(LIGHT);
    expect(getStyle(root, 'lightDark').color).toBe(LIGHT);

    act(() => {
      root.update(getElement(null));
    });
    expect(getStyle(root).color).toBe(LIGHT);

    setColorScheme('dark');
    expect(getStyle(root).color).toBe(DARK);
    expect(getStyle(root, 'light').backgroundColor).toBe(LIGHT);
    expect(getStyle(root, 'lightDark').color).toBe(DARK);
  });

  test('inherited colors keep the color scheme they were resolved with', () => {
    const root = render(
      <html.div style={[styles.color, styles.dark]}>
        <html.span data-testid="test" style={styles.light} />
      </html.div>
    );
    expect(getStyle(root).color).toBe(DARK);
  });

  test('"colorScheme" does not affect media queries', () => {
    const localStyles = css.create({
      root: { color: vars.systemColor }
    });
    expect(renderStyle([localStyles.root, styles.dark]).color).toBe('blue');
  });

  test('"colorScheme" does not restart transitions', () => {
    const localStyles = css.create({
      root: { transitionDuration: '1s' }
    });
    const getElement = (style) => (
      <html.div
        data-testid="test"
        style={[localStyles.root, styles.background, style]}
      />
    );
    const timing = jest.spyOn(ReactNative.Animated, 'timing');
    const root = render(getElement(styles.light));
    const updateStyle = (style) => {
      act(() => {
        root.update(getElement(style));
      });
    };
    updateStyle(styles.light);
    expect(timing).toHaveBeenCalledTimes(0);
    updateStyle(styles.dark);
    expect(timing).toHaveBeenCalledTimes(1);
    updateStyle(styles.dark);
    expect(timing).toHaveBeenCalledTimes(1);
    timing.mockRestore();
  });

  test('"colorScheme" is not passed to React Native', () => {
    const root = render(
      <html.div data-testid="view" style={styles.dark}>
        <html.span data-testid="text" style={styles.dark}>
          text
        </html.span>
        <html.input data-testid="input" style={styles.dark} />
        <html.img data-testid="image" style={styles.dark} />
        text
      </html.div>
    );
    expect(JSON.stringify(root.toJSON())).not.toContain('colorScheme');
    expect(console.warn).not.toHaveBeenCalled();
  });
});
