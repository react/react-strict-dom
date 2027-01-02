/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

describe('css.create(): environment changes', () => {
  let React, ReactNative, act, create, css, html;

  beforeEach(() => {
    // avoid console messages for these tests
    jest.spyOn(console, 'error');
    console.error.mockImplementation(() => {});

    jest.resetModules();
    React = require('react');
    ReactNative = require('react-native');
    ({ act, create } = require('react-test-renderer'));
    ({ css, html } = require('react-strict-dom'));
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  const createStyles = () =>
    css.create({
      root: {
        backgroundColor: {
          default: 'white',
          '@media (prefers-color-scheme: dark)': 'black'
        },
        opacity: {
          default: 1,
          '@media (prefers-reduced-motion: reduce)': 0.5
        },
        paddingTop: '1rem',
        width: '10vw'
      }
    });

  const setWindow = (window) => {
    ReactNative.Dimensions.set({
      window: { ...ReactNative.Dimensions.get('window'), ...window }
    });
  };

  test('updates mounted elements', async () => {
    const styles = createStyles();
    let root;
    await act(async () => {
      root = create(<html.div style={styles.root} />);
    });
    const getStyle = () => root.toJSON().props.style;
    expect(getStyle()).toMatchObject({
      backgroundColor: 'white',
      opacity: 1,
      paddingTop: 16,
      width: 200
    });

    act(() => setWindow({ width: 1000 }));
    expect(getStyle().width).toBe(100);

    act(() => setWindow({ fontScale: 2 }));
    expect(getStyle().paddingTop).toBe(32);

    act(() => ReactNative.Appearance.setColorScheme('dark'));
    expect(getStyle().backgroundColor).toBe('black');

    act(() => ReactNative.Appearance.setColorScheme('unspecified'));
    expect(getStyle().backgroundColor).toBe('white');

    const [eventType, setReduceMotionEnabled] =
      ReactNative.AccessibilityInfo.addEventListener.mock.lastCall;
    expect(eventType).toBe('reduceMotionChanged');
    act(() => setReduceMotionEnabled(true));
    expect(getStyle().opacity).toBe(0.5);
  });

  test('uses the initial reduced motion setting', async () => {
    ReactNative.AccessibilityInfo.isReduceMotionEnabled.mockReturnValueOnce(
      Promise.resolve(true)
    );
    const styles = createStyles();
    let root;
    await act(async () => {
      root = create(<html.div style={styles.root} />);
    });
    expect(root.toJSON().props.style.opacity).toBe(0.5);
  });

  test('includes changes made before elements have subscribed', () => {
    const styles = createStyles();
    function Resize() {
      React.useLayoutEffect(() => {
        setWindow({ width: 1000 });
      }, []);
      return null;
    }
    let root;
    act(() => {
      root = create(
        <>
          <html.div style={styles.root} />
          <Resize />
        </>
      );
    });
    expect(root.toJSON().props.style.width).toBe(100);
  });

  test('updates all elements when a new element is mounted', () => {
    const styles = createStyles();
    const render = (count) => (
      <>
        {Array.from({ length: count }, (_, i) => (
          <html.div key={i} style={styles.root} />
        ))}
      </>
    );
    let root;
    act(() => {
      root = create(render(1));
    });
    act(() => {
      setWindow({ width: 1000 });
      root.update(render(2));
    });
    expect(root.toJSON().map(({ props }) => props.style.width)).toEqual([
      100, 100
    ]);
  });

  test('shares subscriptions between elements', () => {
    const { AccessibilityInfo, Appearance, Dimensions } = ReactNative;
    AccessibilityInfo.addEventListener.mockClear();
    const styles = createStyles();
    act(() => {
      create(
        <html.div style={styles.root}>
          <html.span style={styles.root}>text</html.span>
          <html.img style={styles.root} />
        </html.div>
      );
    });
    expect(AccessibilityInfo.addEventListener).toHaveBeenCalledTimes(1);
    expect(Appearance.addChangeListener).toHaveBeenCalledTimes(1);
    expect(Dimensions.addEventListener).toHaveBeenCalledTimes(1);
  });

  describe('only render the elements that need to', () => {
    const renderTree = (style) => {
      const { compat } = require('react-strict-dom');
      const onRender = jest.fn();
      const element = (
        <compat.native style={style}>
          {(nativeProps) => {
            onRender(nativeProps.style);
            return null;
          }}
        </compat.native>
      );
      let root;
      act(() => {
        root = create(element);
      });
      onRender.mockClear();
      return { onRender, root };
    };

    test('styles without conditions', () => {
      const { a } = css.create({ a: { color: 'red', width: 10 } });
      const { onRender } = renderTree(a);
      act(() => setWindow({ width: 1000 }));
      expect(onRender).not.toHaveBeenCalled();
    });

    test.each([
      ['light-dark()', { backgroundColor: 'light-dark(red, blue)' }],
      ['@media', { width: { default: 1, '@media (width: 1000px)': 2 } }],
      ['calc()', { width: 'calc(1px + 10vw)' }],
      ['rem', { width: '1rem' }],
      ['var()', { width: 'var(--width, 10vw)' }],
      ['vw', { width: '10vw' }]
    ])('%s', (_, style) => {
      const { onRender } = renderTree(css.create({ style }).style);
      act(() => setWindow({ width: 1000 }));
      expect(onRender).toHaveBeenCalled();
    });

    test('styles from functions', () => {
      const { a } = css.create({ a: (width) => ({ width }) });
      const { onRender } = renderTree(a('10vw'));
      act(() => setWindow({ width: 1000 }));
      expect(onRender).toHaveBeenLastCalledWith(
        expect.objectContaining({ width: 100 })
      );
    });
  });

  test('uses changes made before any element has subscribed', () => {
    const styles = css.create({ a: { color: 'red' }, b: { width: '10vw' } });
    let root;
    act(() => {
      root = create(<html.div style={styles.a} />);
    });
    setWindow({ width: 1000 });
    const widths = [];
    const { compat } = require('react-strict-dom');
    act(() => {
      root.update(
        <compat.native style={styles.b}>
          {({ style }) => {
            widths.push(style.width);
            return null;
          }}
        </compat.native>
      );
    });
    // The first render already has the right value
    expect(new Set(widths)).toEqual(new Set([100]));
  });

  test('subscribes when the styles of an element change', () => {
    const styles = css.create({ a: { width: 10 }, b: { width: '10vw' } });
    let root;
    act(() => {
      root = create(<html.div style={styles.a} />);
    });
    act(() => {
      root.update(<html.div style={styles.b} />);
    });
    expect(root.toJSON().props.style.width).toBe(200);
    act(() => setWindow({ width: 1000 }));
    expect(root.toJSON().props.style.width).toBe(100);
  });
});
