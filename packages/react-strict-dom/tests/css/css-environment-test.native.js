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

  test('updates elements that start to depend on the environment', () => {
    const styles = css.create({
      static: { width: 10 },
      viewport: { width: '10vw' }
    });
    const onUnmount = jest.fn();
    function Child() {
      React.useEffect(() => onUnmount, []);
      return null;
    }
    const render = (style) => (
      <html.div style={style}>
        <Child />
      </html.div>
    );
    let root;
    act(() => {
      root = create(render(styles.static));
    });
    act(() => setWindow({ width: 1000 }));
    act(() => root.update(render(styles.viewport)));
    expect(root.toJSON().props.style.width).toBe(100);
    act(() => setWindow({ width: 500 }));
    expect(root.toJSON().props.style.width).toBe(50);
    act(() => root.update(render(styles.static)));
    expect(root.toJSON().props.style.width).toBe(10);
    expect(onUnmount).not.toHaveBeenCalled();
  });

  test('only renders elements that depend on the environment', () => {
    const styles = css.create({
      static: { fontSize: '2em', width: '10px' },
      viewport: { width: '10vw' }
    });
    const onRender = jest.fn();
    act(() => {
      create(
        <>
          <React.Profiler id="static" onRender={onRender}>
            <html.div style={styles.static}>text</html.div>
          </React.Profiler>
          <React.Profiler id="viewport" onRender={onRender}>
            <html.div style={styles.viewport} />
          </React.Profiler>
        </>
      );
    });
    onRender.mockClear();
    act(() => setWindow({ width: 1000 }));
    expect(onRender.mock.calls.map(([id]) => id)).toEqual(['viewport']);
  });

  test('shares subscriptions between elements', () => {
    const styles = createStyles();
    const { AccessibilityInfo, Appearance, Dimensions } = ReactNative;
    AccessibilityInfo.addEventListener.mockClear();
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
});
