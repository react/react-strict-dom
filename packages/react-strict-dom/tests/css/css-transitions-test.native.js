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
      spring: jest.fn((value, config) =>
        Animated.spring(value, { ...config, useNativeDriver: false })
      ),
      timing: jest.fn((value, config) =>
        Animated.timing(value, { ...config, useNativeDriver: false })
      )
    },
    Easing,
    processColor: jest.requireActual(
      'react-native/Libraries/StyleSheet/processColor'
    ).default,
    Platform: {
      ...ReactNative.Platform,
      constants: { reactNativeVersion: { major: 0, minor: 88, patch: 2 } }
    }
  };
});

const linear = { transitionDuration: '1s', transitionTimingFunction: 'linear' };

function advance(ms) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

function render(style, Element = html.div) {
  const getElement = (style) => {
    const styles = css.create({ root: style });
    return <Element style={styles.root} />;
  };
  let root;
  act(() => {
    root = create(getElement(style));
  });
  return {
    // Resolves the animated values
    getStyle: () => JSON.parse(JSON.stringify(root.toJSON().props.style)),
    update: (style) => act(() => root.update(getElement(style)))
  };
}

function getUsesNativeDriver() {
  const { calls } = ReactNative.Animated.timing.mock;
  return calls.map(([, config]) => config.useNativeDriver);
}

function getNumbers(value) {
  const numbers = String(value)
    .match(/-?[\d.]+/g)
    .map(Number);
  // The opacity of colors is optional
  return String(value).startsWith('rgb(') ? [...numbers, 1] : numbers;
}

describe('CSS transitions', () => {
  beforeEach(() => {
    jest.clearAllTimers();
    global.requestAnimationFrame = (callback) => setTimeout(callback, 16);
    global.cancelAnimationFrame = clearTimeout;
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    ReactNative.Animated.timing.mockClear();
    ReactNative.Animated.spring.mockClear();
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
   * The expected values are the computed styles in Chrome at the same times. Each
   * case has the first style, the updates, and then the results.
   */
  describe('matches the browser', () => {
    const cases = [
      [
        'ease (default)',
        { transitionProperty: 'opacity', transitionDuration: '1s', opacity: 0 },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0.295 }],
          [500, { opacity: 0.802 }],
          [800, { opacity: 0.976 }]
        ]
      ],
      [
        'ease',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0.295 }],
          [500, { opacity: 0.802 }],
          [800, { opacity: 0.976 }]
        ]
      ],
      [
        'ease-in',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease-in',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0.062 }],
          [500, { opacity: 0.315 }],
          [800, { opacity: 0.692 }]
        ]
      ],
      [
        'ease-out',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease-out',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0.308 }],
          [500, { opacity: 0.685 }],
          [800, { opacity: 0.938 }]
        ]
      ],
      [
        'ease-in-out',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease-in-out',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0.082 }],
          [500, { opacity: 0.5 }],
          [800, { opacity: 0.918 }]
        ]
      ],
      [
        'steps(4)',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'steps(4, end)',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 0 }],
          [550, { opacity: 0.5 }],
          [800, { opacity: 0.75 }]
        ]
      ],
      [
        'step-start',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'step-start',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [200, { opacity: 1 }],
          [500, { opacity: 1 }]
        ]
      ],
      [
        'percentage translate',
        {
          transitionProperty: 'transform',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          transform: 'translateX(0%)'
        },
        [[0, { transform: 'translateX(50%)' }]],
        [[500, { transform: '25%' }]]
      ],
      [
        'transform from none',
        {
          transitionProperty: 'transform',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear'
        },
        [[0, { transform: 'translateX(100px)' }]],
        [[500, { transform: 50 }]]
      ],
      [
        'transform to none',
        {
          transitionProperty: 'transform',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          transform: 'translateX(100px)'
        },
        [[0, { transform: null }]],
        [[500, { transform: 50 }]]
      ],
      [
        'opacity from initial',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear'
        },
        [[0, { opacity: 0 }]],
        [[500, { opacity: 0.5 }]]
      ],
      [
        'no duration',
        { transitionProperty: 'opacity', opacity: 0 },
        [[0, { opacity: 1 }]],
        [[1, { opacity: 1 }]]
      ],
      [
        'no property',
        {
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [[500, { opacity: 0.5 }]]
      ],
      [
        'all',
        {
          transitionProperty: 'all',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          width: 0,
          opacity: 0
        },
        [[0, { width: 200, opacity: 1 }]],
        [[500, { width: 100, opacity: 0.5 }]]
      ],
      [
        'lists',
        {
          transitionProperty: 'opacity, width',
          transitionDuration: '1s, 2s',
          transitionDelay: '0s, 0.5s',
          transitionTimingFunction: 'linear',
          opacity: 0,
          width: 0
        },
        [[0, { width: 200, opacity: 1 }]],
        [
          [250, { width: 0, opacity: 0.25 }],
          [1000, { width: 50, opacity: 1 }],
          [1500, { width: 100, opacity: 1 }]
        ]
      ],
      [
        'negative delay',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          transitionDelay: '-500ms',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [10, { opacity: 0.51 }],
          [250, { opacity: 0.75 }]
        ]
      ],
      [
        'negative delay with ease',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease',
          transitionDelay: '-500ms',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [
          [10, { opacity: 0.812 }],
          [250, { opacity: 0.96 }]
        ]
      ],
      [
        'interrupted',
        {
          transitionProperty: 'width',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          width: 0
        },
        [
          [0, { width: 100 }],
          [500, { width: 200 }]
        ],
        [
          [250, { width: 25 }],
          [510, { width: 51.5 }],
          [1000, { width: 125 }],
          [1500, { width: 200 }]
        ]
      ],
      [
        'interrupted color',
        {
          transitionProperty: 'backgroundColor',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          backgroundColor: 'rgb(0,0,0)'
        },
        [
          [0, { backgroundColor: 'rgb(200,0,0)' }],
          [500, { backgroundColor: 'rgb(100,200,0)' }]
        ],
        [[1000, { backgroundColor: 'rgb(100, 100, 0)' }]]
      ],
      [
        'interrupted transform',
        {
          transitionProperty: 'transform',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          transform: 'translateX(0px)'
        },
        [
          [0, { transform: 'translateX(100px)' }],
          [500, { transform: 'translateX(200px)' }]
        ],
        [[1000, { transform: 125 }]]
      ],
      [
        'reversed',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0
        },
        [
          [0, { opacity: 1 }],
          [250, { opacity: 0 }]
        ],
        [
          [260, { opacity: 0.24 }],
          [375, { opacity: 0.125 }],
          [490, { opacity: 0.01 }]
        ]
      ],
      [
        'reversed with ease',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'ease',
          opacity: 0
        },
        [
          [0, { opacity: 1 }],
          [250, { opacity: 0 }]
        ],
        [
          [300, { opacity: 0.355 }],
          [450, { opacity: 0.085 }],
          [600, { opacity: 0.005 }]
        ]
      ],
      [
        'independent properties',
        {
          transitionProperty: 'opacity, width',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0,
          width: 0
        },
        [
          [0, { opacity: 1 }],
          [500, { width: 200 }]
        ],
        [
          [750, { opacity: 0.75, width: 50 }],
          [1000, { opacity: 1, width: 100 }],
          [1250, { opacity: 1, width: 150 }]
        ]
      ],
      [
        'unrelated update',
        {
          transitionProperty: 'transform',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          transform: 'translateX(0px)',
          height: 0
        },
        [
          [0, { transform: 'translateX(100px)' }],
          [500, { height: 10 }]
        ],
        [[750, { transform: 75 }]]
      ],
      [
        'auto',
        {
          transitionProperty: 'width',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          width: 'auto',
          position: 'absolute'
        },
        [[0, { width: 200 }]],
        [[500, { width: 200 }]]
      ],
      [
        'shorthand',
        {
          transitionProperty: 'margin',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          marginTop: 0
        },
        [[0, { marginTop: 100 }]],
        [[500, { marginTop: 50 }]]
      ],
      [
        'transparent',
        {
          transitionProperty: 'backgroundColor',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          backgroundColor: 'transparent'
        },
        [[0, { backgroundColor: 'rgb(200,100,0)' }]],
        [[500, { backgroundColor: 'rgba(200, 100, 0, 0.5)' }]]
      ],
      [
        'background from initial',
        {
          transitionProperty: 'backgroundColor',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear'
        },
        [[0, { backgroundColor: 'rgb(200,100,0)' }]],
        [[500, { backgroundColor: 'rgba(200, 100, 0, 0.5)' }]]
      ],
      [
        'all with a color',
        {
          transitionProperty: 'all',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          color: 'rgb(0,0,0)',
          borderTopColor: 'red'
        },
        [[0, { borderTopColor: 'blue' }]],
        [[500, { borderTopColor: 'rgb(128, 0, 128)' }]]
      ],
      [
        'kebab',
        {
          transitionProperty: 'margin-top',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          marginTop: 0
        },
        [[0, { marginTop: 100 }]],
        [[500, { marginTop: 50 }]]
      ],
      [
        'reversed twice',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0
        },
        [
          [0, { opacity: 1 }],
          [500, { opacity: 0 }],
          [750, { opacity: 1 }]
        ],
        [
          [600, { opacity: 0.4 }],
          [800, { opacity: 0.3 }],
          [1000, { opacity: 0.5 }],
          [1400, { opacity: 0.9 }]
        ]
      ],
      [
        'none',
        {
          transitionProperty: 'none',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0
        },
        [[0, { opacity: 1 }]],
        [[100, { opacity: 1 }]]
      ],
      [
        'property removed from the list',
        {
          transitionProperty: 'opacity',
          transitionDuration: '1s',
          transitionTimingFunction: 'linear',
          opacity: 0
        },
        [
          [0, { opacity: 1 }],
          [500, { transitionProperty: 'width' }]
        ],
        [[600, { opacity: 1 }]]
      ]
    ];

    test.each(cases)('%s', (_, base, updates, results) => {
      let style = base;
      let now = 0;
      const root = render(style);
      const steps = [
        ...updates.map(([time, update]) => ({ time, update })),
        ...results.map(([time, expected]) => ({ expected, time }))
      ].sort((a, b) => a.time - b.time);
      for (const { expected, time, update } of steps) {
        if (time > now) {
          advance(time - now);
          now = time;
        }
        if (update != null) {
          style = Object.fromEntries(
            Object.entries({ ...style, ...update }).filter(
              ([, value]) => value != null
            )
          );
          root.update(style);
          continue;
        }
        for (const property in expected) {
          const value = root.getStyle()[property];
          const actual = getNumbers(
            property === 'transform' ? value[0].translateX : value
          );
          getNumbers(expected[property]).forEach((number, i) => {
            // Values change once per frame
            const tolerance = Math.max(
              0.035,
              Math.abs(number) * 0.05,
              2 * (number > 1)
            );
            expect(Math.abs(actual[i] - number)).toBeLessThanOrEqual(tolerance);
          });
        }
      }
    });
  });

  test('children use the color of a transition of all properties', () => {
    const styles = css.create({
      root: (color) => ({ ...linear, color, fontSize: 20 })
    });
    const getElement = (color) => (
      <html.div style={styles.root(color)}>
        <html.span>text</html.span>
      </html.div>
    );
    let root;
    act(() => {
      root = create(getElement('rgb(0, 0, 0)'));
    });
    expect(root.root.findByType('Animated.Text')).toBeDefined();
    act(() => {
      root.update(getElement('rgb(200, 0, 0)'));
    });
    advance(512);
    const { style } = root.root.findByType('Animated.Text').props;
    const [red] = getNumbers(String(style.color.__getValue()).slice(4));
    expect(red).toBeGreaterThan(90);
    expect(red).toBeLessThan(110);
    expect(style.fontSize).toBe(20);
  });

  test('springs can be interrupted', () => {
    const style = {
      transitionProperty: 'width',
      transitionTimingFunction: 'spring(1, 100, 10, 0)'
    };
    const root = render({ ...style, width: 0 });
    root.update({ ...style, width: 100 });
    advance(160);
    const { width } = root.getStyle();
    expect(width).toBeGreaterThan(20);
    root.update({ ...style, width: 0 });
    expect(Math.abs(root.getStyle().width - width)).toBeLessThan(8);
    expect(ReactNative.Animated.spring).toHaveBeenCalledTimes(2);
  });

  test('calc()', () => {
    const { getStyle, update } = render({
      ...linear,
      transform: 'translateX(calc(-50% + 8px))',
      width: 'calc(100vh - 100px)'
    });
    update({
      ...linear,
      transform: 'translateX(calc(-50% + 28px))',
      width: 'calc(100px / 2)'
    });
    advance(500);
    const { transform, width } = getStyle();
    expect(width / 475).toBeCloseTo(1, 1);
    expect(transform[0].translateX).toBe('-50%');
    expect(transform[1].translateX / 18).toBeCloseTo(1, 1);
  });

  test('unsupported values change without a transition', () => {
    const root = render({
      ...linear,
      boxShadow: '0px 0px 0px rgba(0, 0, 0, 0.1)',
      transform: 'translateX(0px)',
      width: 'auto'
    });
    root.update({
      ...linear,
      boxShadow: '0px 10px 10px rgba(0, 0, 0, 0.5)',
      transform: 'scale(2)',
      width: 200
    });
    expect(root.getStyle()).toMatchObject({
      boxShadow: '0px 10px 10px rgba(0, 0, 0, 0.5)',
      transform: [{ scale: 2 }],
      width: 200
    });
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('The number and types of transforms')
    );
    expect(ReactNative.Animated.timing).not.toHaveBeenCalled();
  });

  describe('native driver', () => {
    test('is used by opacity and transform', () => {
      const root = render({ ...linear, opacity: 0 });
      root.update({ ...linear, opacity: 1, transform: 'scale(2)' });
      expect(getUsesNativeDriver()).toEqual([true]);
    });

    test('is not used by other properties or percentages', () => {
      const root = render({ ...linear, transform: 'translateX(0%)', width: 0 });
      root.update({ ...linear, transform: 'translateX(50%)', width: 0 });
      advance(1100);
      root.update({ ...linear, transform: 'translateX(50%)', width: 100 });
      expect(getUsesNativeDriver()).toEqual([false, false]);
    });

    test('transitions change driver if another property needs it', () => {
      const style = { ...linear, transitionTimingFunction: 'ease' };
      const root = render({ ...style, opacity: 0, width: 0 });
      root.update({ ...style, opacity: 1, width: 0 });
      advance(200);
      root.update({ ...style, opacity: 1, width: 100 });
      expect(getUsesNativeDriver()).toEqual([true, false, false]);
      expect(root.getStyle().opacity).toBeCloseTo(0.295, 1);
      advance(300);
      // The value in Chrome when there is no other transition
      expect(root.getStyle().opacity).toBeCloseTo(0.802, 1);
    });

    test('is not used with CSS animations if the transition could need the JS driver', () => {
      const animationName = css.keyframes({
        from: { transform: 'scale(0)' },
        to: { transform: 'scale(1)' }
      });
      const style = { ...linear, animationDuration: '1s', animationName };
      const root = render({ ...style, opacity: 0 });
      root.update({ ...style, opacity: 1 });
      expect(new Set(getUsesNativeDriver())).toEqual(new Set([false]));
    });
  });
});
