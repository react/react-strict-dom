/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

describe('css.* themes', () => {
  const ReactNative = require('../../src/native/react-native');
  const windowDimensions = ReactNative.Dimensions.get('window');

  beforeEach(() => {
    jest.spyOn(console, 'error');
    jest.spyOn(console, 'warn');
    console.error.mockImplementation(() => {});
    console.warn.mockImplementation(() => {});
  });

  afterEach(() => {
    act(() => {
      ReactNative.Appearance.setColorScheme('light');
      ReactNative.Dimensions.set({ window: windowDimensions });
    });
    console.error.mockRestore();
    console.warn.mockRestore();
  });

  test('css.defineConsts', () => {
    const constants = css.defineConsts({
      redColor: 'red',
      blueColor: 'blue'
    });
    expect(constants).toMatchSnapshot('constants');
    expect(() => {
      constants.redColor = 'black';
    }).toThrow();
  });

  test('css.defineVars', () => {
    const tokens = css.defineVars({
      rootColor: 'red',
      themeAwareColor: {
        default: 'blue',
        '@media (prefers-color-scheme: dark)': 'green'
      }
    });

    expect(tokens).toMatchSnapshot('tokens');

    const styles = css.create({
      rootColor: {
        color: tokens.rootColor
      },
      themeAwareColor: {
        color: tokens.themeAwareColor
      }
    });

    let root;
    act(() => {
      root = create(<html.span style={styles.rootColor} />);
    });
    expect(root.toJSON().props.style.color).toBe('red');
    act(() => {
      root = create(<html.span style={styles.themeAwareColor} />);
    });
    expect(root.toJSON().props.style.color).toBe('blue');

    // dark theme
    act(() => {
      ReactNative.Appearance.setColorScheme('dark');
    });
    act(() => {
      root = create(<html.span style={styles.themeAwareColor} />);
    });
    expect(root.toJSON().props.style.color).toBe('green');
  });

  test('css.createTheme', () => {
    const tokens = css.defineVars({
      rootColor: 'red'
    });
    const theme = css.createTheme(tokens, {
      rootColor: 'green'
    });

    expect(theme).toMatchSnapshot('theme');

    const styles = css.create({
      rootColor: {
        color: tokens.rootColor
      }
    });

    let root;
    act(() => {
      root = create(<html.span style={[theme, styles.rootColor]} />);
    });
    expect(root.toJSON().props.style.color).toBe('green');
  });

  test('does not parse malformed vars', () => {
    const styles = css.create({
      unfinished: {
        color: 'var(--testUnfinished'
      },
      bad: {
        color: 'var(bad--input)'
      },
      noVarFunc: {
        color: '--noVarFunc'
      },
      invalidVarFunc: {
        color: 'var ( --invalidVarFunc)'
      }
    });

    let root;
    act(() => {
      root = create(<html.span style={styles.unfinished} />);
    });
    expect(root.toJSON().props.style.color).toEqual(undefined);
    act(() => {
      root = create(<html.span style={styles.bad} />);
    });
    expect(root.toJSON().props.style.color).toEqual(undefined);
    act(() => {
      root = create(<html.span style={styles.noVarFunc} />);
    });
    expect(root.toJSON().props.style.color).toEqual('--noVarFunc');
    act(() => {
      root = create(<html.span style={styles.invalidVarFunc} />);
    });
    expect(root.toJSON().props.style.color).toEqual('var ( --invalidVarFunc)');
  });

  test('handles undefined variables', () => {
    const styles = css.create({
      root: {
        width: 'var(--unprovided)'
      }
    });
    let root;
    act(() => {
      root = create(<html.span style={styles.root} />);
    });
    expect(root.toJSON().props.style).toMatchSnapshot();
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('unrecognized custom property "--unprovided"')
    );
  });

  test('inherited themes', () => {
    const tokens = css.defineVars({
      rootColor: 'red',
      otherColor: 'pink'
    });
    const theme = css.createTheme(tokens, {
      rootColor: 'green'
    });
    const nestedTheme = css.createTheme(tokens, {
      rootColor: {
        default: 'blue',
        '@media (prefers-color-scheme: dark)': 'purple'
      }
    });

    const styles = css.create({
      root: {
        backgroundColor: tokens.otherColor,
        color: tokens.rootColor
      },
      input: {
        '::placeholder': {
          color: tokens.rootColor
        }
      }
    });

    let root;
    act(() => {
      root = create(
        <>
          <html.span style={styles.root}>Expect color:red</html.span>
          <html.span style={[theme, styles.root]}>Expect color:green</html.span>
          <html.input
            placeholder="Expect placeholderTextColor:green"
            style={[theme, styles.input]}
          />
          <html.div style={theme}>
            <html.span style={styles.root}>
              Expect color:green (inherited)
            </html.span>
            <html.input
              placeholder="Expect placeholderTextColor:green"
              style={styles.input}
            />
            <html.div style={nestedTheme}>
              <html.span style={styles.root}>
                Expect color:blue (nested)
              </html.span>
              <html.input
                placeholder="Expect placeholderTextColor:blue"
                style={styles.input}
              />
            </html.div>
          </html.div>
          <html.span style={styles.root}>Expect color:red</html.span>
        </>
      );
    });
    expect(root.toJSON()).toMatchSnapshot();
  });

  test('variables defined after a theme has rendered', () => {
    const tokens = css.defineVars({ color: 'red' });
    const theme = css.createTheme(tokens, { color: 'green' });
    let setChildren;
    function Lazy() {
      const [children, _setChildren] = React.useState(null);
      React.useEffect(() => {
        setChildren = _setChildren;
      }, []);
      return children;
    }
    let root;
    act(() => {
      root = create(
        <html.div style={theme}>
          <Lazy />
        </html.div>
      );
    });

    const lazyTokens = css.defineVars({ color: 'blue' });
    const styles = css.create({
      root: {
        backgroundColor: lazyTokens.color,
        color: tokens.color
      }
    });
    act(() => {
      setChildren(<html.span style={styles.root} />);
    });
    expect(root.toJSON().children[0].props.style).toMatchObject({
      backgroundColor: 'blue',
      color: 'green'
    });
  });

  test.each(['light', 'dark'])(
    'updates a width-dependent variable in %s mode',
    (colorScheme) => {
      const tokens = css.defineVars({
        fontSize: {
          default: '1rem',
          '@media (min-width: 400px)': '2rem'
        }
      });
      const styles = css.create({ text: { fontSize: tokens.fontSize } });
      act(() => {
        ReactNative.Appearance.setColorScheme(colorScheme);
      });
      act(() => {
        ReactNative.Dimensions.set({
          window: {
            fontScale: 1,
            height: 1000,
            width: 200
          }
        });
      });
      let root;
      act(() => {
        root = create(<html.span style={styles.text} />);
      });
      expect(root.toJSON().props.style.fontSize).toBe(16);

      act(() => {
        ReactNative.Dimensions.set({
          window: {
            fontScale: 1,
            height: 1000,
            width: 400
          }
        });
      });
      act(() => {
        root.update(<html.span style={styles.text} />);
      });
      expect(root.toJSON().props.style.fontSize).toBe(32);
    }
  );

  test('resolves nested media, aliases and omitted variable declarations', () => {
    const wide = '@media (min-width: 400px)';
    const dark = '@media (prefers-color-scheme: dark)';
    const tokens = css.defineVars({
      size: {
        default: '1rem',
        [wide]: { default: '2rem', [dark]: '3rem' },
        [dark]: '1.5rem'
      },
      opacity: { default: null, [wide]: 0 },
      color: { default: 'red', [dark]: null },
      width: { default: '10px', '@media (width >= 400px)': '20px' }
    });
    const aliases = css.defineVars({
      fontSize: { default: '1rem', [wide]: tokens.size }
    });
    const styles = css.create({
      text: {
        color: tokens.color,
        fontSize: aliases.fontSize,
        minWidth: tokens.width,
        opacity: tokens.opacity.replace(')', ', 1)')
      }
    });
    act(() => {
      ReactNative.Appearance.setColorScheme('dark');
    });
    act(() => {
      ReactNative.Dimensions.set({
        window: {
          fontScale: 1,
          height: 1000,
          width: 200
        }
      });
    });
    let root;
    act(() => {
      root = create(<html.span style={styles.text} />);
    });
    expect(root.toJSON().props.style).toMatchObject({
      color: 'red',
      fontSize: 16,
      minWidth: 10,
      opacity: 1
    });

    act(() => {
      ReactNative.Dimensions.set({
        window: {
          fontScale: 1,
          height: 1000,
          width: 400
        }
      });
    });
    act(() => {
      root.update(<html.span style={styles.text} />);
    });
    expect(root.toJSON().props.style).toMatchObject({
      color: 'red',
      fontSize: 48,
      minWidth: 10,
      opacity: 0
    });
  });

  test('matches compound media in scoped theme overrides', () => {
    const tokens = css.defineVars({ color: 'red' });
    const theme = css.createTheme(tokens, {
      color: {
        default: 'blue',
        '@media (min-width: 400px) and (prefers-color-scheme: dark)': 'green'
      }
    });
    const styles = css.create({ text: { color: tokens.color } });
    act(() => {
      ReactNative.Dimensions.set({
        window: {
          height: 1000,
          width: 400
        }
      });
    });
    const render = () => (
      <>
        <html.span style={styles.text} />
        <html.div style={theme}>
          <html.span style={styles.text} />
        </html.div>
      </>
    );
    let root;
    act(() => {
      root = create(render());
    });
    expect(root.toJSON()[1].children[0].props.style.color).toBe('blue');

    act(() => {
      ReactNative.Appearance.setColorScheme('dark');
    });
    act(() => {
      root.update(render());
    });
    expect(root.toJSON()[0].props.style.color).toBe('red');
    expect(root.toJSON()[1].children[0].props.style.color).toBe('green');
  });

  test('css.defineVars and css.createTheme: kebab-case keys', () => {
    const tokens = css.defineVars({
      'button-primary-background': 'red',
      'button-primary-color': {
        default: 'blue',
        '@media (prefers-color-scheme: dark)': 'green'
      }
    });
    const theme = css.createTheme(tokens, {
      'button-primary-background': 'purple'
    });

    const styles = css.create({
      root: {
        backgroundColor: tokens['button-primary-background'],
        color: tokens['button-primary-color']
      }
    });

    let root;
    act(() => {
      root = create(<html.span style={styles.root} />);
    });
    expect(root.toJSON().props.style.backgroundColor).toBe('red');
    expect(root.toJSON().props.style.color).toBe('blue');

    act(() => {
      root = create(<html.span style={[theme, styles.root]} />);
    });
    expect(root.toJSON().props.style.backgroundColor).toBe('purple');
    expect(console.warn).not.toHaveBeenCalled();
  });

  test('css.defineVars and css.createTheme: fixed names', () => {
    const tokens = css.defineVars({
      '--fixed-color': {
        default: 'red',
        '@media (prefers-color-scheme: dark)': 'pink'
      },
      '--fixedColor': 'blue',
      scopedColor: 'var(--fixed-color)'
    });
    expect(tokens['--fixed-color']).toBe('var(--fixed-color)');
    expect(tokens['--fixedColor']).toBe('var(--fixedColor)');

    const theme = css.createTheme(tokens, {
      '--fixed-color': 'green'
    });
    const styles = css.create({
      root: {
        // by name
        backgroundColor: 'var(--fixed-color)',
        // by reference
        borderTopColor: tokens['--fixed-color'],
        borderBottomColor: tokens['--fixedColor'],
        color: tokens.scopedColor
      }
    });
    const render = (theme) => {
      let root;
      act(() => {
        root = create(
          <html.div style={theme}>
            <html.span style={styles.root} />
          </html.div>
        );
      });
      return root.toJSON().children[0].props.style;
    };

    expect(render()).toMatchObject({
      backgroundColor: 'red',
      borderTopColor: 'red',
      borderBottomColor: 'blue',
      color: 'red'
    });
    expect(render(theme)).toMatchObject({
      backgroundColor: 'green',
      borderTopColor: 'green',
      borderBottomColor: 'blue',
      color: 'green'
    });
    expect(console.warn).not.toHaveBeenCalled();

    act(() => {
      ReactNative.Appearance.setColorScheme('dark');
    });
    expect(render().backgroundColor).toBe('pink');

    // The last definition of a fixed name is used
    css.defineVars({ '--fixed-color': 'orange' });
    expect(render()).toMatchObject({
      backgroundColor: 'orange',
      borderTopColor: 'orange',
      color: 'orange'
    });
  });

  describe('css.types', () => {
    test.each([
      ['angle', '40deg'],
      ['color', 'red'],
      ['image', 'url(image.png)'],
      ['integer', 4],
      ['length', '1em'],
      ['lengthPercentage', '50%'],
      ['number', 4.4],
      ['percentage', '50%'],
      ['resolution', '96dpi'],
      ['time', '1s'],
      ['transformFunction', 'translateX(10px)'],
      ['transformList', 'translateX(10px) rotate(40deg)'],
      ['url', 'url(image.png)']
    ])('%s returns the value', (type, value) => {
      expect(css.types[type](value)).toBe(value);
    });

    test('numbers are converted to units', () => {
      expect(css.types.length(10)).toBe('10px');
      expect(css.types.lengthPercentage(10)).toBe('10px');
      expect(css.types.percentage(0.5)).toBe('50%');
      expect(
        css.types.length({
          default: 10,
          '@media (min-width: 400px)': { default: 20 }
        })
      ).toEqual({
        default: '10px',
        '@media (min-width: 400px)': { default: '20px' }
      });
    });

    test('resolves in css.defineVars and css.createTheme', () => {
      const tokens = css.defineVars({
        color: css.types.color({
          default: 'blue',
          '@media (prefers-color-scheme: dark)': 'green'
        }),
        lineHeight: css.types.length(20),
        opacity: css.types.number(0.5),
        width: css.types.percentage(0.5)
      });
      const theme = css.createTheme(tokens, {
        color: css.types.color('red')
      });
      const styles = css.create({
        root: {
          color: tokens.color,
          lineHeight: tokens.lineHeight,
          opacity: tokens.opacity,
          width: tokens.width
        }
      });
      const render = (style) => {
        let root;
        act(() => {
          root = create(<html.span style={style} />);
        });
        return root.toJSON().props.style;
      };

      expect(render(styles.root)).toMatchObject({
        color: 'blue',
        lineHeight: 20,
        opacity: 0.5,
        width: '50%'
      });
      expect(render([theme, styles.root]).color).toBe('red');

      act(() => {
        ReactNative.Appearance.setColorScheme('dark');
      });
      expect(render(styles.root).color).toBe('green');
    });
  });
});
