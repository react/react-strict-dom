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
    act(() => {
      create(
        <html.div>
          <html.span>text</html.span>
          <html.img />
        </html.div>
      );
    });
    expect(AccessibilityInfo.addEventListener).toHaveBeenCalledTimes(1);
    expect(Appearance.addChangeListener).toHaveBeenCalledTimes(1);
    expect(Dimensions.addEventListener).toHaveBeenCalledTimes(1);
  });
});
