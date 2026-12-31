/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { css, html } from 'react-strict-dom';
import * as React from 'react';
import * as ReactNative from 'react-native';
import { act, create } from 'react-test-renderer';

// Use the real Animated, so that the tests can check the value of styles
jest.mock('react-native/Libraries/TurboModule/TurboModuleRegistry', () => ({
  get: () => null,
  getEnforcing: () => ({})
}));
jest.mock('react-native/Libraries/ReactNative/RendererProxy', () => ({}));
jest.mock('react-native/Libraries/Utilities/Platform', () => ({
  default: jest.requireActual('../__mocks__/react-native').Platform
}));
jest.mock('react-native', () => {
  const ReactNative = jest.requireActual('../__mocks__/react-native');
  const { default: Animated } = jest.requireActual(
    'react-native/Libraries/Animated/AnimatedImplementation'
  );
  const { default: Easing } = jest.requireActual(
    'react-native/Libraries/Animated/Easing'
  );
  return {
    ...ReactNative,
    Animated: {
      ...ReactNative.Animated,
      ...Animated,
      createAnimatedComponent: ReactNative.Animated.createAnimatedComponent,
      // There is no native driver in tests
      timing: jest.fn((value, config) =>
        Animated.timing(value, { ...config, useNativeDriver: false })
      )
    },
    Easing,
    Platform: {
      ...ReactNative.Platform,
      constants: { reactNativeVersion: { major: 0, minor: 88, patch: 2 } }
    }
  };
});

const fade = css.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });
const move = css.keyframes({
  '0%': { transform: 'translateX(0px)' },
  '50%': { transform: 'translateX(100px)' },
  '100%': { transform: 'translateX(200px)' }
});
const grow = css.keyframes({ from: { width: 0 }, to: { width: 200 } });

function advance(ms) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

function render(element) {
  let root;
  act(() => {
    root = create(element);
  });
  return root;
}

function update(root, element) {
  act(() => {
    root.update(element);
  });
}

function getStyle(root) {
  // Resolves the animated values
  return JSON.parse(JSON.stringify(root.toJSON().props.style));
}

function getUsesNativeDriver() {
  const { calls } = ReactNative.Animated.timing.mock;
  return calls.map(([, config]) => config.useNativeDriver);
}

describe('css.keyframes()', () => {
  beforeEach(() => {
    global.requestAnimationFrame = (callback) => setTimeout(callback, 16);
    global.cancelAnimationFrame = clearTimeout;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    ReactNative.Animated.timing.mockClear();
    ReactNative.Platform.constants.reactNativeVersion.minor = 88;
  });

  afterEach(() => {
    expect(console.error).not.toHaveBeenCalledWith(
      expect.stringContaining('React Strict DOM')
    );
    console.error.mockRestore();
    console.warn.mockRestore();
    delete global.requestAnimationFrame;
    delete global.cancelAnimationFrame;
  });

  /**
   * The expected values are the computed styles in Chrome at the same times
   */
  describe('matches the browser', () => {
    const linear = {
      animationDuration: '1s',
      animationTimingFunction: 'linear'
    };
    const infinite = { ...linear, animationIterationCount: 'infinite' };

    const cases = [
      // Timing functions
      [
        'ease (default)',
        fade,
        { animationDuration: '1s' },
        [
          [200, 0.295],
          [500, 0.802],
          [800, 0.976]
        ]
      ],
      [
        'ease-in-out',
        fade,
        { animationDuration: '1s', animationTimingFunction: 'ease-in-out' },
        [
          [200, 0.082],
          [500, 0.5],
          [800, 0.918]
        ]
      ],
      [
        'ease-out',
        fade,
        { animationDuration: '1s', animationTimingFunction: 'ease-out' },
        [
          [200, 0.308],
          [500, 0.685],
          [800, 0.938]
        ]
      ],
      [
        'cubic-bezier()',
        fade,
        {
          animationDuration: '1s',
          animationTimingFunction: 'cubic-bezier(0.2, 0, 0, 1)'
        },
        [
          [200, 0.5],
          [500, 0.878],
          [800, 0.985]
        ]
      ],
      [
        'steps(4)',
        fade,
        {
          animationDuration: '1s',
          animationFillMode: 'forwards',
          animationTimingFunction: 'steps(4)'
        },
        [
          [100, 0],
          [300, 0.25],
          [600, 0.5],
          [900, 0.75],
          [1500, 1]
        ]
      ],
      [
        'steps(4, jump-start)',
        fade,
        {
          animationDuration: '1s',
          animationTimingFunction: 'steps(4, jump-start)'
        },
        [
          [100, 0.25],
          [300, 0.5],
          [600, 0.75],
          [900, 1]
        ]
      ],
      [
        'steps(4, jump-none)',
        fade,
        {
          animationDuration: '1s',
          animationTimingFunction: 'steps(4, jump-none)'
        },
        [
          [100, 0],
          [300, 0.333],
          [600, 0.667],
          [900, 1]
        ]
      ],
      [
        'steps(4, jump-both)',
        fade,
        {
          animationDuration: '1s',
          animationTimingFunction: 'steps(4, jump-both)'
        },
        [
          [100, 0.2],
          [300, 0.4],
          [600, 0.6],
          [900, 0.8]
        ]
      ],
      [
        'steps(2) with 3 keyframes',
        move,
        {
          ...infinite,
          animationDirection: 'alternate',
          animationTimingFunction: 'steps(2)'
        },
        [
          [100, 0],
          [300, 50],
          [600, 100],
          [900, 150],
          [1100, 150],
          [1300, 100],
          [1600, 50],
          [1900, 0]
        ]
      ],
      [
        'ease-in with 3 keyframes',
        move,
        { animationDuration: '1s', animationTimingFunction: 'ease-in' },
        [
          [250, 31.536],
          [500, 100],
          [750, 131.536]
        ]
      ],
      [
        'animationTimingFunction in keyframes',
        css.keyframes({
          '0%': {
            animationTimingFunction: 'ease-in',
            transform: 'translateX(0px)'
          },
          '50%': {
            animationTimingFunction: 'steps(2, start)',
            transform: 'translateX(100px)'
          },
          '100%': { transform: 'translateX(200px)' }
        }),
        linear,
        [
          [125, 9.346],
          [250, 31.536],
          [375, 62.186],
          [600, 150],
          [900, 200]
        ]
      ],

      // Keyframes
      [
        '"0%, 100%" selector',
        css.keyframes({ '0%, 100%': { opacity: 0 }, '50%': { opacity: 1 } }),
        linear,
        [
          [250, 0.5],
          [500, 1],
          [750, 0.5]
        ]
      ],
      [
        'only a "to" keyframe',
        css.keyframes({ to: { opacity: 1 } }),
        { ...linear, opacity: 0.5 },
        [
          [250, 0.625],
          [750, 0.875]
        ]
      ],

      // Direction and iterations
      [
        'reverse',
        fade,
        {
          animationDirection: 'reverse',
          animationDuration: '1s',
          animationTimingFunction: 'ease-in'
        },
        [
          [200, 0.692],
          [800, 0.062]
        ]
      ],
      [
        'alternate',
        fade,
        { ...infinite, animationDirection: 'alternate' },
        [
          [250, 0.25],
          [750, 0.75],
          [1250, 0.75],
          [1750, 0.25],
          [2250, 0.25]
        ]
      ],
      [
        'alternate, 2 iterations',
        fade,
        {
          ...linear,
          animationDirection: 'alternate',
          animationFillMode: 'forwards',
          animationIterationCount: 2
        },
        [
          [750, 0.75],
          [1250, 0.75],
          [2200, 0]
        ]
      ],
      [
        'alternate-reverse',
        fade,
        { ...infinite, animationDirection: 'alternate-reverse' },
        [
          [250, 0.75],
          [750, 0.25],
          [1250, 0.25],
          [1750, 0.75]
        ]
      ],
      [
        'infinite',
        fade,
        infinite,
        [
          [250, 0.25],
          [1250, 0.25],
          [3250, 0.25]
        ]
      ],
      [
        'infinite with a delay',
        fade,
        { ...infinite, animationDelay: '500ms' },
        [
          [750, 0.25],
          [1750, 0.25],
          [2750, 0.25]
        ]
      ],
      [
        '1.5 iterations',
        fade,
        {
          ...linear,
          animationFillMode: 'forwards',
          animationIterationCount: 1.5
        },
        [
          [750, 0.75],
          [1250, 0.25],
          [2000, 0.5]
        ]
      ],
      [
        '0 iterations',
        fade,
        { ...linear, animationFillMode: 'both', animationIterationCount: 0 },
        [[100, 0]]
      ],

      // Delay and fill mode
      [
        'no fill',
        fade,
        { ...linear, animationDelay: '500ms', opacity: 0.5 },
        [
          [250, 0.5],
          [750, 0.25],
          [2000, 0.5]
        ]
      ],
      [
        'both',
        fade,
        {
          ...linear,
          animationDelay: '500ms',
          animationFillMode: 'both',
          opacity: 0.5
        },
        [
          [250, 0],
          [750, 0.25],
          [2000, 1]
        ]
      ],
      [
        'negative delay',
        fade,
        { ...linear, animationDelay: '-500ms', opacity: 0.2 },
        [
          [100, 0.6],
          [400, 0.9]
        ]
      ],
      [
        'no duration',
        fade,
        { animationDuration: '0s', animationFillMode: 'both', opacity: 0.2 },
        [[100, 1]]
      ]
    ];

    test.each(cases)('%s', (_, animationName, style, expected) => {
      const styles = css.create({ root: { ...style, animationName } });
      const root = render(<html.div style={styles.root} />);
      expect(root.toJSON().type).toBe('Animated.View');
      let time = 0;
      for (const [ms, value] of expected) {
        advance(ms - time);
        time = ms;
        const { opacity, transform } = getStyle(root);
        const received = transform?.[0].translateX ?? opacity;
        const scale = transform != null ? 200 : 1;
        // Frames are 16ms apart
        expect(Math.abs(received - value) / scale).toBeLessThan(0.04);
      }
    });
  });

  test('colors and layout', () => {
    const animationName = css.keyframes({
      from: { backgroundColor: 'rgb(0,0,0)', width: '0px' },
      to: { backgroundColor: 'rgb(200,100,0)', width: '10em' }
    });
    const styles = css.create({
      root: {
        animationDuration: '1s',
        animationFillMode: 'forwards',
        animationName,
        fontSize: 20
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(1100);
    expect(getStyle(root)).toMatchObject({
      backgroundColor: 'rgba(200, 100, 0, 1)',
      width: 200
    });
  });

  test('currentcolor', () => {
    const animationName = css.keyframes({
      from: { backgroundColor: 'currentcolor' },
      to: { backgroundColor: 'red' }
    });
    const styles = css.create({
      root: { animationDuration: '1s', animationName, color: 'rgb(0,0,255)' }
    });
    const root = render(<html.div style={styles.root} />);
    expect(getStyle(root).backgroundColor).toBe('rgba(0, 0, 255, 1)');
  });

  test('light-dark()', () => {
    const color = 'light-dark(rgb(0, 0, 0), rgb(255, 255, 255))';
    const animationName = css.keyframes({
      from: { backgroundColor: color },
      to: { backgroundColor: 'light-dark(red, green)', colorScheme: 'dark' }
    });
    const styles = css.create({
      dark: { colorScheme: 'dark' },
      root: { animationDuration: '1s', animationName }
    });
    const LIGHT = 'rgba(0, 0, 0, 1)';
    const DARK = 'rgba(255, 255, 255, 1)';

    const root = render(<html.div style={styles.root} />);
    expect(getStyle(root).backgroundColor).toBe(LIGHT);
    // The element, or an ancestor, sets the color scheme
    update(root, <html.div style={[styles.root, styles.dark]} />);
    expect(getStyle(root).backgroundColor).toBe(DARK);
    expect(getStyle(root)).not.toHaveProperty('colorScheme');
    const inherited = render(
      <html.div style={styles.dark}>
        <html.div style={styles.root} />
      </html.div>
    );
    const [child] = inherited.toJSON().children;
    expect(JSON.stringify(child.props.style)).toContain(DARK);
  });

  test('calc()', () => {
    const name = css.keyframes({
      from: {
        transform: 'translateX(calc(-50% + 0px))',
        width: 'calc(0px * 2)'
      },
      to: { transform: 'translateX(-100%)', width: 'calc(100vh - 100px)' }
    });
    const styles = css.create({
      root: {
        animationDuration: 'calc(500ms * 2)',
        animationName: name,
        animationTimingFunction: 'linear'
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(500);
    const { transform, width } = getStyle(root);
    expect(width / 900).toBeCloseTo(0.5, 1);
    expect(parseFloat(transform[0].translateX) / -75).toBeCloseTo(1, 1);
  });

  test('variables', () => {
    const vars = css.defineVars({ width: '200px' });
    const theme = css.createTheme(vars, { width: '400px' });
    const animationName = css.keyframes({
      from: { width: vars.width },
      to: { width: vars.width }
    });
    const styles = css.create({
      root: { animationDuration: '1s', animationName }
    });
    const root = render(<html.div style={styles.root} />);
    expect(getStyle(root).width).toBe(200);
    update(root, <html.div style={[theme, styles.root]} />);
    expect(getStyle(root).width).toBe(400);
  });

  test.each([
    ['html.div', html.div],
    ['html.button', html.button],
    ['html.span', html.span],
    ['html.img', html.img],
    ['html.input', html.input]
  ])('animates %s', (_, Element) => {
    const styles = css.create({
      root: {
        animationDuration: '1s',
        animationName: fade,
        animationTimingFunction: 'linear'
      }
    });
    const root = render(<Element style={styles.root} />);
    advance(500);
    expect(getStyle(root).opacity).toBeCloseTo(0.5, 1);
  });

  test('multiple animations', () => {
    const styles = css.create({
      root: {
        animationDuration: '1s, 2s',
        animationFillMode: 'forwards',
        animationName: `${fade}, ${grow}`,
        animationTimingFunction: 'linear'
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(1100);
    const { opacity, width } = getStyle(root);
    expect(opacity).toBe(1);
    expect(width).toBeCloseTo(110, -1);
  });

  test('animationPlayState', () => {
    const styles = css.create({
      paused: { animationPlayState: 'paused' },
      root: {
        animationDuration: '1s',
        animationName: fade,
        animationTimingFunction: 'linear'
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(400);
    update(root, <html.div style={[styles.root, styles.paused]} />);
    advance(1000);
    expect(getStyle(root).opacity).toBeCloseTo(0.4, 1);
    update(root, <html.div style={styles.root} />);
    advance(400);
    expect(getStyle(root).opacity).toBeCloseTo(0.8, 1);
  });

  test('changing styles does not restart the animation', () => {
    const styles = css.create({
      root: (animationDuration, opacity) => ({
        animationDuration,
        animationName: fade,
        animationTimingFunction: 'linear',
        opacity
      })
    });
    const root = render(<html.div style={styles.root('1s', 0.5)} />);
    advance(400);
    update(root, <html.div style={styles.root('1s', 0.2)} />);
    expect(getStyle(root).opacity).toBeCloseTo(0.4, 1);
    advance(100);
    expect(getStyle(root).opacity).toBeCloseTo(0.5, 1);
    update(root, <html.div style={styles.root('2s', 0.2)} />);
    expect(getStyle(root).opacity).toBeCloseTo(0.25, 1);
    advance(2000);
    expect(getStyle(root).opacity).toBe(0.2);
  });

  test('changing animationName restarts the animation', () => {
    const styles = css.create({
      none: { animationName: 'none' },
      root: {
        animationDuration: '1s',
        animationName: fade,
        animationTimingFunction: 'linear',
        opacity: 0.7
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(500);
    update(root, <html.div style={[styles.root, styles.none]} />);
    expect(root.toJSON().type).toBe('Animated.View');
    expect(getStyle(root).opacity).toBe(0.7);
    update(root, <html.div style={styles.root} />);
    expect(getStyle(root).opacity).toBe(0);
  });

  test('removes animated styles that end at an automatic value', () => {
    const styles = css.create({
      root: {
        animationDuration: '1s',
        animationName: grow,
        animationTimingFunction: 'linear'
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(500);
    expect(getStyle(root).width).toBeCloseTo(100, -1);
    advance(600);
    expect(getStyle(root)).not.toHaveProperty('width');
  });

  test('transforms that are different from those of the element', () => {
    const styles = css.create({
      root: {
        animationDuration: '1s',
        animationName: move,
        animationTimingFunction: 'linear',
        transform: 'rotate(45deg)'
      }
    });
    const root = render(<html.div style={styles.root} />);
    advance(500);
    expect(getStyle(root).transform[0].translateX).toBeCloseTo(100, -1);
    advance(600);
    expect(getStyle(root).transform).toEqual([{ rotate: '45deg' }]);
  });

  test('warns if keyframes cannot be interpolated', () => {
    const auto = css.keyframes({
      from: { height: 0 },
      to: { height: 'auto' }
    });
    const toWidth = css.keyframes({ to: { width: 100 } });
    const transforms = css.keyframes({
      from: { transform: 'translateX(0px)' },
      to: { transform: 'rotate(45deg)' }
    });
    const styles = css.create({
      root: (animationName) => ({ animationDuration: '1s', animationName })
    });
    const root = render(<html.div style={styles.root(toWidth)} />);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('can\'t animate "width"')
    );
    expect(getStyle(root)).not.toHaveProperty('width');
    update(root, <html.div style={styles.root(transforms)} />);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('can\'t animate "transform"')
    );
    expect(getStyle(root)).not.toHaveProperty('transform');
    update(root, <html.div style={styles.root(auto)} />);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('can\'t animate "height"')
    );
    expect(getStyle(root)).not.toHaveProperty('height');
  });

  test('children inherit animated text styles', () => {
    const animationName = css.keyframes({
      from: { color: 'rgb(0,0,0)' },
      to: { color: 'rgb(200,100,0)' }
    });
    const styles = css.create({
      child: { animationDuration: '1s', animationName: fade },
      root: {
        animationDuration: '1s',
        animationFillMode: 'forwards',
        animationName
      }
    });
    const root = render(
      <html.div style={styles.root}>
        <html.span style={styles.child}>text</html.span>
      </html.div>
    );
    advance(1100);
    const [text] = root.toJSON().children;
    expect(text.type).toBe('Animated.Text');
    expect(text.props.style.color.__getValue()).toBe('rgba(200, 100, 0, 1)');
    // The parent and child use the inherited value, so need the same driver
    expect(getUsesNativeDriver()).toEqual([false, false]);
  });

  describe('native driver', () => {
    const styles = css.create({
      opacity: (opacity) => ({ opacity }),
      root: (animationName) => ({ animationDuration: '1s', animationName }),
      transition: (transitionProperty) => ({
        backgroundColor: 'red',
        opacity: 1,
        transitionDuration: '1s',
        transitionProperty
      })
    });
    const percentages = css.keyframes({
      from: { transform: 'translateX(-100%)' },
      to: { transform: 'translateX(0)' }
    });

    test('is used by properties that do not change the layout', () => {
      render(<html.div style={styles.root(`${fade}, ${move}`)} />);
      expect(getUsesNativeDriver()).toEqual([true, true]);
    });

    test('is not used if one of the animations changes the layout', () => {
      render(<html.div style={styles.root(`${fade}, ${grow}`)} />);
      expect(getUsesNativeDriver()).toEqual([false, false]);
    });

    test('is used by layout properties in React Native 0.89', () => {
      ReactNative.Platform.constants.reactNativeVersion.minor = 89;
      render(<html.div style={styles.root(grow)} />);
      expect(getUsesNativeDriver()).toEqual([true]);
    });

    test('is not used by percentages', () => {
      ReactNative.Platform.constants.reactNativeVersion.minor = 89;
      render(<html.div style={styles.root(percentages)} />);
      expect(getUsesNativeDriver()).toEqual([false]);
    });

    test('is not used with transitions that use the JS driver', () => {
      const transition = styles.transition('backgroundColor');
      render(<html.div style={[transition, styles.root(fade)]} />);
      expect(getUsesNativeDriver()).toEqual([false]);
      ReactNative.Animated.timing.mockClear();
      render(
        <html.div style={[styles.transition('opacity'), styles.root(fade)]} />
      );
      expect(getUsesNativeDriver()).toEqual([true]);
    });

    test('is not used by a transition if the animation cannot use it', () => {
      const element = (opacity) => (
        <html.div
          style={[
            styles.transition('opacity'),
            styles.opacity(opacity),
            styles.root(percentages)
          ]}
        />
      );
      const root = render(element(1));
      update(root, element(0));
      // The view only has the animated values of the animation
      expect(root.toJSON().props.style.opacity).toBe(0);
      expect(typeof root.toJSON().props.style.transform[0].translateX).toBe(
        'object'
      );
    });
  });
});
