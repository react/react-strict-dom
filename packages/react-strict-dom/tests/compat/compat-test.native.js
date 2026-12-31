/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import { css, compat, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';
import { Image, Pressable, Text, TextInput, View } from 'react-native';

describe('<compat.native>', () => {
  beforeEach(() => {
    // avoid console messages for these tests
    jest.spyOn(console, 'error');
    console.error.mockImplementation(() => {});
    jest.spyOn(console, 'warn');
    console.warn.mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
    console.warn.mockRestore();
    jest.clearAllMocks();
  });

  test('errors if no function child', () => {
    expect(() =>
      act(() => {
        create(
          <compat.native>
            <View />
          </compat.native>
        );
      })
    ).toThrow();
  });

  test('default', () => {
    const styles = css.create({
      block: {
        paddingInline: '2rem'
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native style={styles.block}>
          {(nativeProps) => (
            <Pressable {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('default');
  });

  test('"as" equals "div"', () => {
    const styles = css.create({
      view: {
        paddingInline: '2rem'
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native as="div" style={styles.view}>
          {(nativeProps) => (
            <View {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('as=div');
  });

  test('"as" equals "img"', () => {
    const styles = css.create({
      image: {
        aspectRatio: '16/9'
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native as="img" srcSet="1x.img, 2x.img 2x" style={styles.image}>
          {(nativeProps) => (
            <Image {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('as=img');
  });

  test('"as" equals "input"', () => {
    const styles = css.create({
      input: {
        '::placeholder': {
          color: 'green'
        }
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native as="input" style={styles.input} type="password">
          {(nativeProps) => (
            <TextInput {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('as=input');
  });

  test('"as" equals "span"', () => {
    const styles = css.create({
      text: {
        color: 'blue',
        lineClamp: 3
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native as="span" style={styles.text}>
          {(nativeProps) => (
            <Text {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('as=span');
  });

  test('"as" equals "textarea"', () => {
    const styles = css.create({
      textarea: {}
    });

    let root;
    act(() => {
      root = create(
        <compat.native as="textarea" rows={3} style={styles.textarea}>
          {(nativeProps) => (
            <TextInput {...nativeProps} accessibilityLabel="label" />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('as=textarea');
  });

  test('nested', () => {
    const styles = css.create({
      block: {
        color: 'red'
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native style={styles.block}>
          {(nativeProps) => (
            <View {...nativeProps} accessibilityLabel="label">
              <html.span>back to html</html.span>
            </View>
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('nested');
  });

  test('styled', () => {
    const styles = css.create({
      block: {
        paddingInline: '2rem'
      }
    });

    let root;
    act(() => {
      root = create(
        <compat.native style={styles.block}>
          {(nativeProps) => (
            <Pressable
              {...nativeProps}
              accessibilityLabel="label"
              style={[{ position: 'absolute' }, nativeProps.style]}
            />
          )}
        </compat.native>
      );
    });
    expect(root.toJSON()).toMatchSnapshot('styled');
  });

  describe('"styleProps"', () => {
    const vars = css.defineVars({ brand: 'blue', space: '1rem' });
    const theme = css.createTheme(vars, { brand: 'magenta' });
    const styles = css.create({
      brand: { color: vars.brand },
      content: { color: 'green', display: 'flex', gap: vars.space },
      contentPadding: { padding: 8 },
      gray: { color: 'gray' },
      grow: { flexGrow: 1 },
      icon: { color: 'inherit', width: vars.space },
      root: { color: 'red', fontSize: '2rem', lineHeight: 1.5 },
      scroll: { height: 100 },
      transition: { opacity: 0.5, transitionProperty: 'opacity' }
    });

    const render = (element) => {
      let root;
      act(() => {
        root = create(element);
      });
      return root;
    };

    const getNativeProps = (props, wrap = (element) => element) => {
      const children = jest.fn(() => <View />);
      render(wrap(<compat.native {...props} children={children} />));
      return children.mock.lastCall[0];
    };

    // The mock of React Native doesn't include ScrollView
    const ScrollView = ({ children, contentContainerStyle, ...props }) => (
      <View {...props}>
        <View children={children} style={contentContainerStyle} />
      </View>
    );

    const ScrollElement = ({ children, contentContainerStyle }) => (
      <compat.native
        style={[styles.root, styles.scroll]}
        styleProps={{ contentContainerStyle }}
      >
        {(nativeProps) => (
          <ScrollView {...nativeProps}>
            <html.div data-testid="child" style={styles.grow}>
              text
            </html.div>
            {children}
          </ScrollView>
        )}
      </compat.native>
    );

    const getHostProps = (root, props) =>
      root.root.find(
        (node) =>
          typeof node.type === 'string' &&
          Object.keys(props).every((key) => node.props[key] === props[key])
      ).props;

    test('adds resolved styles to the native props', () => {
      const { icon, style, testID } = getNativeProps({
        'data-testid': 'icon',
        style: styles.scroll,
        styleProps: { icon: [styles.icon, styles.brand], none: null }
      });
      expect(icon).toEqual({ color: 'blue', width: 16 });
      expect(style).toEqual({ height: 100 });
      expect(testID).toBe('icon');
    });

    test('is not affected by missing styles', () => {
      const nativeProps = getNativeProps({ styleProps: { none: null } });
      expect(nativeProps).not.toHaveProperty('none');
      expect(nativeProps).not.toHaveProperty('styleProps');
    });

    test('resolves light-dark() using the inherited "colorScheme"', () => {
      const schemeStyles = css.create({
        color: { color: 'light-dark(black, white)' },
        dark: { colorScheme: 'dark' },
        light: { colorScheme: 'light' }
      });
      const { icon, overridden } = getNativeProps({
        style: schemeStyles.dark,
        styleProps: {
          icon: schemeStyles.color,
          overridden: [schemeStyles.color, schemeStyles.light]
        }
      });
      expect(icon).toEqual({ color: 'white' });
      expect(overridden).toEqual({ color: 'black' });
    });

    test('inherits from the styles of the element and its ancestors', () => {
      const wrap = (element) => (
        <html.div style={styles.root}>{element}</html.div>
      );
      const styleProps = { icon: styles.icon, gray: styles.gray };
      let nativeProps = getNativeProps({ styleProps }, wrap);
      // Only includes the inherited styles that are asked for
      expect(nativeProps.icon).toEqual({ color: 'red', width: 16 });
      expect(nativeProps.gray).toEqual({ color: 'gray' });
      nativeProps = getNativeProps({ style: styles.gray, styleProps }, wrap);
      expect(nativeProps.icon.color).toBe('gray');
      // There is nothing to inherit
      nativeProps = getNativeProps({ styleProps });
      expect(nativeProps.icon).toEqual({ width: 16 });
    });

    test('uses the theme of the element and of each style', () => {
      const { a, b } = getNativeProps({
        style: theme,
        styleProps: { a: styles.brand, b: styles.gray }
      });
      expect([a.color, b.color]).toEqual(['magenta', 'gray']);
      const { c, d } = getNativeProps({
        styleProps: { c: [theme, styles.brand], d: styles.brand }
      });
      expect([c.color, d.color]).toEqual(['magenta', 'blue']);
    });

    test('resolves unitless lineHeight', () => {
      const { text } = getNativeProps({ styleProps: { text: styles.root } });
      expect(text).toEqual({ color: 'red', fontSize: 32, lineHeight: 48 });
    });

    test('does not include transitions', () => {
      const { a } = getNativeProps({ styleProps: { a: styles.transition } });
      expect(a).toEqual({ opacity: 0.5 });
    });

    test('"contentContainerStyle" provides context to children', () => {
      const root = render(
        <ScrollElement contentContainerStyle={[theme, styles.content]}>
          <html.span data-testid="themed" style={styles.brand} />
        </ScrollElement>
      );
      expect(root.toJSON().props.style).toEqual({ height: 100 });
      expect(root.toJSON().children[0].props.style).toMatchObject({
        display: 'flex',
        flexDirection: 'row',
        // The content must be able to overflow
        flexShrink: 0,
        gap: 16
      });
      // A flex child, without an error message
      expect(getHostProps(root, { testID: 'child' }).style.flexShrink).toBe(1);
      expect(console.error).not.toHaveBeenCalledWith(
        expect.stringContaining('display:flex')
      );
      expect(getHostProps(root, { children: 'text' }).style).toMatchObject({
        color: 'green',
        fontSize: 32
      });
      expect(getHostProps(root, { testID: 'themed' }).style.color).toBe(
        'magenta'
      );
    });

    test('changes to "contentContainerStyle" do not remount children', () => {
      const onMount = jest.fn();
      const Child = () => {
        React.useEffect(() => {
          onMount();
        }, []);
        return null;
      };
      const root = render(
        <ScrollElement contentContainerStyle={null}>
          <Child />
        </ScrollElement>
      );
      for (const style of [styles.contentPadding, styles.content, theme]) {
        act(() => {
          root.update(
            <ScrollElement contentContainerStyle={style}>
              <Child />
            </ScrollElement>
          );
        });
      }
      expect(onMount).toHaveBeenCalledTimes(1);
    });
  });
});
