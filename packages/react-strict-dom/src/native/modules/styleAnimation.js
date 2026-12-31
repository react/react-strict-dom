/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type { ReactNativeStyle } from '../../types/renderer.native';
import type { SetMotionState } from './useStyleTransition';

import * as React from 'react';
import * as ReactNative from '../react-native';

import { warnMsg } from '../../shared/logUtils';
import { resolveKeyframes } from '../css/keyframes';
import { parseTimeValue } from '../css/parseTimeValue';
import { getEasing, getPoints, isSteps } from '../css/timingFunctions';
import { getTransitionProperties } from './useStyleTransition';

export type StyleAnimationProps = Readonly<{
  isPaused: boolean,
  setMotionState: SetMotionState,
  state: AnimationState | void
}>;

type Keyframe = Readonly<{
  offset: number,
  style: ReactNativeStyle,
  timingFunction: string | void
}>;

type Options = Readonly<{
  // True if the element could inherit an animated value
  inheritsAnimation: boolean,
  resolveKeyframe: (style: { +[string]: unknown }) => ReactNativeStyle
}>;

type Timeline = Readonly<{
  // Properties that go back to a value that can't be interpolated, such as
  // 'auto'. Their animated style is removed at the end.
  autoProperties: ReadonlyArray<string>,
  delay: number,
  duration: number,
  // The last value of the timeline: the number of iterations, or the length of
  // the repeating part if the animation is infinite.
  end: number,
  infinite: boolean,
  value: ReactNative.Animated.Value
}>;

export type AnimationState = Readonly<{
  clock: Clock,
  // Finished timelines that have 'autoProperties'
  finished: ReadonlyArray<Timeline>,
  key: string,
  style: { +[string]: unknown },
  timelines: ReadonlyArray<Timeline>,
  useNativeDriver: boolean
}>;

// Moves the value past the last iteration, where 'animationFillMode' applies.
const AFTER = 0.0001;

// The progress when the animation has no effect, i.e., before or after it runs
// without a matching 'animationFillMode'.
const NO_EFFECT = -1;

// Based on the allowlist in React Native
const NATIVE_PROPERTIES =
  /^(opacity|transform|zIndex|backgroundColor|border(Bottom|End|Left|Right|Start|Top)?Color|border((Bottom|Top)(End|Left|Right|Start)|(End|Start)(End|Start))?Radius)$/;

// Properties that can also use the native driver in React Native 0.89
const NATIVE_LAYOUT_PROPERTIES =
  /^((min|max)(Height|Width)|height|width|bottom|left|right|top|end|start|flex(Basis|Grow|Shrink)?|aspectRatio|(margin|padding)(Bottom|End|Horizontal|Left|Right|Start|Top|Vertical)?|border(Bottom|End|Left|Right|Start|Top)?Width|gap|rowGap|columnGap)$/;

// Children can inherit the animated value of these properties. All the values
// used by an element must have the same driver, so always use the JS driver.
const INHERITED_PROPERTIES =
  /^(color|font.*|letterSpacing|lineHeight|text(Decoration|Indent).*)$/;

const ZERO_PROPERTIES =
  /^(border.*(Radius|Width)|flexGrow|letterSpacing|margin.*|min(Height|Width)|padding.*|.*[gG]ap)$/;

const INITIAL_VALUES: { +[string]: string | number } = {
  backgroundColor: 'transparent',
  flexShrink: 0,
  opacity: 1
};

const INITIAL_TRANSFORMS: { +[string]: string | number } = {
  rotate: '0deg',
  rotateX: '0deg',
  rotateY: '0deg',
  rotateZ: '0deg',
  scale: 1,
  scaleX: 1,
  scaleY: 1,
  scaleZ: 1,
  skewX: '0deg',
  skewY: '0deg'
};

function list(value: unknown, initial: string): Array<string> {
  // Don't split the arguments of functions, e.g., 'cubic-bezier(0, 0, 1, 1)'
  return value == null
    ? [initial]
    : String(value)
        .split(/,(?![^(]*\))/)
        .map((v) => v.trim());
}

function time(value: string): number {
  // Lone time values are already parsed by css.create()
  return /s$/i.test(value) ? parseTimeValue(value) : parseFloat(value) || 0;
}

/**
 * Shared by every version of the same animation, so that it doesn't restart when
 * its styles change.
 */
class Clock {
  name: unknown;
  _elapsed: number = 0;
  _startTime: number | null = null;

  constructor(name: unknown) {
    this.name = name;
  }

  getElapsed(): number {
    const startTime = this._startTime;
    return startTime != null ? Date.now() - startTime : this._elapsed;
  }

  start(): void {
    this._startTime = Date.now() - this._elapsed;
  }

  stop(): void {
    this._elapsed = this.getElapsed();
    this._startTime = null;
  }
}

/**
 * A browser finds the value of a property by turning the time into a "directed
 * progress" (the position within the keyframes), and then easing between the 2
 * nearest keyframes.
 */
function getDirectedProgress(
  value: ReactNative.Animated.Value,
  end: number,
  direction: string,
  fillsBackwards: boolean,
  fillsForwards: boolean
): ReactNative.Animated.Interpolation<number> {
  const inputRange: Array<number> = [];
  const outputRange: Array<number> = [];
  let i = 0;
  do {
    const reversed =
      direction === 'reverse' ||
      (direction === 'alternate' && i % 2 === 1) ||
      (direction === 'alternate-reverse' && i % 2 === 0);
    const length = Math.min(1, end - i);
    inputRange.push(i, i + length);
    outputRange.push(reversed ? 1 : 0, reversed ? 1 - length : length);
    i += 1;
  } while (i < end);
  if (!fillsBackwards) {
    inputRange.unshift(-AFTER);
    outputRange.unshift(NO_EFFECT);
  }
  if (!fillsForwards) {
    inputRange.push(end + AFTER);
    outputRange.push(NO_EFFECT);
  }
  return value.interpolate({ extrapolate: 'clamp', inputRange, outputRange });
}

/**
 * Interpolations have one easing function, and it can't be steps. Otherwise the
 * easing is applied to the progress, before it's used to find the value.
 */
function getEasedProgress(
  progress: ReactNative.Animated.Interpolation<number>,
  offsets: ReadonlyArray<number>,
  timingFunctions: ReadonlyArray<string>
): ReactNative.Animated.Interpolation<number> {
  const inputRange: Array<number> = [];
  const outputRange: Array<number> = [];
  for (let i = 0; i < offsets.length - 1; i++) {
    const start = offsets[i];
    const length = offsets[i + 1] - start;
    for (const [x, y] of getPoints(timingFunctions[i])) {
      inputRange.push(start + x * length);
      outputRange.push(start + y * length);
    }
  }
  if (inputRange[inputRange.length - 1] < 1) {
    inputRange.push(1);
    outputRange.push(1);
  }
  return progress.interpolate({ inputRange, outputRange });
}

function getInitialValue(property: string, value: $FlowFixMe): $FlowFixMe {
  if (property === 'transform') {
    return value.map((transform: { +[string]: unknown }) => {
      const name = Object.keys(transform)[0];
      const isPercentage = String(transform[name]).endsWith('%');
      return { [name]: INITIAL_TRANSFORMS[name] ?? (isPercentage ? '0%' : 0) };
    });
  }
  return (
    INITIAL_VALUES[property] ??
    (typeof value === 'number' && ZERO_PROPERTIES.test(property) ? 0 : null)
  );
}

/**
 * React Native throws an error if it can't interpolate between the values
 */
function normalizeValues(
  values: ReadonlyArray<$FlowFixMe>,
  isColor: boolean
): ?ReadonlyArray<$FlowFixMe> {
  if (isColor || values.every((value) => typeof value === 'number')) {
    return values;
  }
  // The unit is optional for zero, e.g., '0' and '100%'
  const unit = values.some((value) => /^-?[\d.]+%$/.test(value)) ? '%' : '';
  const strings = values.map((value) =>
    value === 0 ? `0${unit}` : String(value)
  );
  const patterns = strings.map((value) => value.replace(/-?[\d.]+/g, '#'));
  return patterns.every((v) => v === patterns[0] && v.includes('#'))
    ? strings
    : null;
}

function normalizeProperty(
  property: string,
  values: ReadonlyArray<$FlowFixMe>
): ?ReadonlyArray<$FlowFixMe> {
  if (property !== 'transform') {
    return normalizeValues(values, /color$/i.test(property));
  }
  const names = values[0].map((t: $FlowFixMe) => Object.keys(t)[0]);
  const matches = values.every(
    (transforms) =>
      transforms.length === names.length &&
      transforms.every((t: $FlowFixMe, i: number) => t[names[i]] != null)
  );
  if (!matches || names.includes('matrix')) {
    return null;
  }
  const columns = names.map((name: string, i: number) =>
    normalizeValues(
      values.map((transforms) => transforms[i][name]),
      false
    )
  );
  return columns.includes(null)
    ? null
    : values.map((_, i) =>
        names.map((name: string, j: number) => ({ [name]: columns[j][i] }))
      );
}

function createState(
  key: string,
  clock: Clock,
  animations: ReadonlyArray<?ReadonlyArray<Keyframe>>,
  style: ReactNativeStyle,
  inheritsAnimation: boolean
): AnimationState {
  const delays = list(style.animationDelay, '0');
  const directions = list(style.animationDirection, 'normal');
  const durations = list(style.animationDuration, '0');
  const fillModes = list(style.animationFillMode, 'none');
  const iterationCounts = list(style.animationIterationCount, '1');
  const timingFunctions = list(style.animationTimingFunction, 'ease');

  const version = ReactNative.Platform.constants?.reactNativeVersion;
  const canDriveLayout =
    version != null && (version.major > 0 || version.minor >= 89);

  const elapsed = clock.getElapsed();
  const animatedStyle: { [string]: unknown } = {};
  const timelines: Array<Timeline> = [];
  let useNativeDriver = !inheritsAnimation && !hasLayoutTransition(style);

  animations.forEach((keyframes, i) => {
    if (keyframes == null) {
      return;
    }
    const get = (values: ReadonlyArray<string>) => values[i % values.length];
    const delay = time(get(delays));
    const direction = get(directions);
    const duration = time(get(durations));
    const fillMode = get(fillModes);
    const iterationCount = get(iterationCounts);
    const infinite = iterationCount === 'infinite' && duration > 0;
    const end = infinite
      ? direction.startsWith('alternate')
        ? 2
        : 1
      : Math.max(0, parseFloat(iterationCount) || 0);

    const fillsBackwards =
      delay <= 0 || fillMode === 'backwards' || fillMode === 'both';
    const fillsForwards =
      infinite || fillMode === 'forwards' || fillMode === 'both';

    // Animated.loop() resets the value to the one it was created with
    const value = new ReactNative.Animated.Value(0);
    const autoProperties: Array<string> = [];
    const timeline = {
      autoProperties,
      delay,
      // An animation without a duration still has a 'forwards' fill
      duration: Math.max(1, duration),
      end,
      infinite,
      value
    };
    value.setValue(getPosition(timeline, elapsed));
    timelines.push(timeline);

    const getProgress = (backwards: boolean, forwards: boolean) =>
      getDirectedProgress(value, end, direction, backwards, forwards);
    const progress = getProgress(fillsBackwards, fillsForwards);

    const properties = new Set(
      keyframes.flatMap((keyframe) => Object.keys(keyframe.style))
    );
    for (const property of properties) {
      const inputRange: Array<number> = [];
      let values: Array<$FlowFixMe> = [];
      const easings: Array<string> = [];
      for (const { offset, style, timingFunction } of keyframes) {
        if (style[property] != null) {
          inputRange.push(offset);
          values.push(style[property]);
          easings.push(timingFunction ?? get(timingFunctions));
        }
      }
      if (values.length === 0) {
        continue;
      }

      // The value of the property when it isn't animated. The value from an
      // earlier animation isn't used.
      const styleValue = style[property];
      const isAnimatedValue =
        typeof styleValue === 'object' && !Array.isArray(styleValue);
      const base: $FlowFixMe =
        styleValue != null && !isAnimatedValue
          ? styleValue
          : getInitialValue(property, values[0]);

      if (inputRange[0] !== 0) {
        inputRange.unshift(0);
        values.unshift(base);
        easings.unshift(get(timingFunctions));
      }
      if (inputRange[inputRange.length - 1] !== 1) {
        inputRange.push(1);
        values.push(base);
      }
      const normalizedValues = values.includes(null)
        ? null
        : normalizeProperty(property, values);
      if (normalizedValues == null) {
        if (__DEV__) {
          warnMsg(
            `can't animate "${property}" in css.keyframes(). The first and last values must be in the keyframes or the styles of the element, and every value must have the same units or types of transforms.`
          );
        }
        continue;
      }
      values = [...normalizedValues];

      const hasEasedProgress = easings
        .slice(0, inputRange.length - 1)
        .some((v) => v !== easings[0] || isSteps(v));
      const easing = hasEasedProgress ? undefined : getEasing(easings[0]);

      let source = progress;
      if (!fillsBackwards || !fillsForwards) {
        const valuesWithBase =
          base != null ? normalizeProperty(property, [base, ...values]) : null;
        if (valuesWithBase == null) {
          // Hold the last value until the animated style is removed
          source = getProgress(true, true);
          autoProperties.push(property);
        } else {
          inputRange.unshift(NO_EFFECT);
          values = [...valuesWithBase];
          easings.unshift('linear');
        }
      }
      if (hasEasedProgress) {
        source = getEasedProgress(source, inputRange, easings);
      }

      const interpolate = (outputRange: $FlowFixMe) =>
        source.interpolate({ easing, inputRange, outputRange });

      if (property === 'transform') {
        animatedStyle.transform = values[0].map((t: $FlowFixMe, j: number) => {
          const name = Object.keys(t)[0];
          return { [name]: interpolate(values.map((v) => v[j][name])) };
        });
      } else {
        animatedStyle[property] = interpolate(values);
      }

      if (
        INHERITED_PROPERTIES.test(property) ||
        !(
          NATIVE_PROPERTIES.test(property) ||
          (canDriveLayout && NATIVE_LAYOUT_PROPERTIES.test(property))
        ) ||
        // React Native 0.89 crashes if the native driver is given percentages
        // https://github.com/react/react-native/issues/61394
        JSON.stringify(values).includes('%')
      ) {
        useNativeDriver = false;
      }
    }
  });

  return {
    clock,
    finished: [],
    key,
    style: animatedStyle,
    timelines,
    useNativeDriver
  };
}

/**
 * Transitions of these properties use the JS driver
 */
function hasLayoutTransition(style: ReactNativeStyle): boolean {
  return (
    getTransitionProperties(style.transitionProperty)?.some(
      (property) =>
        property !== 'opacity' &&
        property !== 'transform' &&
        style[property] != null
    ) === true
  );
}

function getPosition(
  { delay, duration, end, infinite }: Timeline,
  elapsed: number
): number {
  const position = (elapsed - delay) / duration;
  return infinite
    ? position > end
      ? position % end
      : position
    : Math.min(end + AFTER, position);
}

/**
 * Each animation is a value that moves linearly from "-delay / duration" to the
 * number of iterations. Everything else is an interpolation of that value, so it
 * runs on the native driver and can be paused and resumed from any point.
 */
function createAnimation(
  timeline: Timeline,
  elapsed: number,
  useNativeDriver: boolean
): $FlowFixMe {
  const { Animated, Easing } = ReactNative;
  const { duration, end, infinite, value } = timeline;
  const from = getPosition(timeline, elapsed);
  value.setValue(from);
  const move = (toValue: number, distance: number) =>
    Animated.timing(value, {
      duration: distance * duration,
      easing: Easing.linear,
      isInteraction: false,
      toValue,
      useNativeDriver
    });
  if (!infinite) {
    return move(end + AFTER, end + AFTER - from);
  }
  if (from === 0) {
    return Animated.loop(move(end, end));
  }
  return Animated.sequence([
    move(end, end - from),
    Animated.timing(value, {
      duration: 0,
      isInteraction: false,
      toValue: 0,
      useNativeDriver
    }),
    Animated.loop(move(end, end))
  ]);
}

/**
 * The properties that children could inherit an animated value of
 */
export function getAnimatedProperties(animationName: unknown): Array<string> {
  return list(animationName, 'none').flatMap(
    (name) =>
      resolveKeyframes(name)?.flatMap((keyframe) =>
        Object.keys(keyframe.style)
      ) ?? []
  );
}

/**
 * Finds the style of an element with CSS animations. This isn't a hook, so that
 * elements without animations don't pay for it. "StyleAnimation" must be rendered
 * to run the animations.
 */
export function applyStyleAnimation(
  style: ReactNativeStyle,
  styleWithTransitions: ReactNativeStyle,
  state: AnimationState | void,
  setMotionState: SetMotionState,
  { inheritsAnimation, resolveKeyframe }: Options
): ReactNativeStyle {
  const { animationName } = style;
  const isAnimated = animationName != null && animationName !== 'none';

  let nextState = state;
  if (isAnimated) {
    const animations = list(animationName, 'none').map((name) =>
      resolveKeyframes(name)?.map((keyframe) => ({
        ...keyframe,
        style: resolveKeyframe(keyframe.style)
      }))
    );
    const styleValues: { [string]: unknown } = {};
    for (const keyframes of animations) {
      for (const keyframe of keyframes ?? []) {
        for (const property in keyframe.style) {
          styleValues[property] = style[property];
        }
      }
    }
    const key = JSON.stringify([
      animations,
      styleValues,
      style.animationDelay,
      style.animationDirection,
      style.animationDuration,
      style.animationFillMode,
      style.animationIterationCount,
      style.animationTimingFunction,
      inheritsAnimation,
      hasLayoutTransition(style)
    ]);
    if (state?.key !== key) {
      const clock =
        state != null && state.clock.name === animationName
          ? state.clock
          : new Clock(animationName);
      nextState = createState(key, clock, animations, style, inheritsAnimation);
    }
  } else if (state != null && state.key !== '') {
    // Restart if the same animation is used again
    nextState = {
      clock: new Clock(null),
      finished: [],
      key: '',
      style: {},
      timelines: [],
      useNativeDriver: false
    };
  }
  if (nextState !== state) {
    const animation = nextState;
    setMotionState((prevState) => ({ ...prevState, animation }));
  }

  // An element that could be animated always gets a new style object, so that
  // it uses an Animated renderer. Switching renderers remounts the element.
  const {
    /* eslint-disable no-unused-vars */
    animationDelay: _delay,
    animationDirection: _direction,
    animationDuration: _duration,
    animationFillMode: _fillMode,
    animationIterationCount: _iterationCount,
    animationName: _name,
    animationPlayState: _playState,
    animationTimingFunction: _timingFunction,
    transitionDelay: _transitionDelay,
    transitionDuration: _transitionDuration,
    transitionProperty: _transitionProperty,
    transitionTimingFunction: _transitionTimingFunction,
    /* eslint-enable no-unused-vars */
    ...styleWithAnimations
  } = isAnimated &&
  nextState?.useNativeDriver === false &&
  !hasLayoutTransition(style)
    ? // The transition uses the native driver, but the animation can't. An
      // element can't use both, so the transition doesn't run.
      style
    : styleWithTransitions;

  if (nextState != null) {
    const { finished, style: animatedStyle } = nextState;
    const removed = finished.flatMap((timeline) => timeline.autoProperties);
    for (const property in animatedStyle) {
      if (!removed.includes(property)) {
        styleWithAnimations[property] = animatedStyle[property] as $FlowFixMe;
      }
    }
  }

  return styleWithAnimations;
}

/**
 * Runs the animations of an element. Only rendered around elements that could be
 * animated.
 */
export component StyleAnimation(
  children: React.Node,
  ...{ isPaused, setMotionState, state }: StyleAnimationProps
) {
  const { clock, timelines, useNativeDriver } = state ?? {};

  React.useEffect(() => {
    if (
      clock == null ||
      timelines == null ||
      timelines.length === 0 ||
      isPaused
    ) {
      return;
    }
    const elapsed = clock.getElapsed();
    clock.start();
    const animations = timelines.map((timeline) =>
      createAnimation(timeline, elapsed, useNativeDriver === true)
    );
    animations.forEach((animation, i) => {
      const timeline = timelines[i];
      animation.start(({ finished }) => {
        if (finished && timeline.autoProperties.length > 0) {
          setMotionState((prevState) => {
            const { animation } = prevState;
            return animation != null && animation.timelines === timelines
              ? {
                  ...prevState,
                  animation: {
                    ...animation,
                    finished: [...animation.finished, timeline]
                  }
                }
              : prevState;
          });
        }
      });
    });
    return () => {
      clock.stop();
      animations.forEach((animation) => animation.stop());
    };
  }, [clock, isPaused, setMotionState, timelines, useNativeDriver]);

  return children;
}

// eslint-disable-next-line no-unreachable
export function isPaused(animationPlayState: unknown): boolean {
  return list(animationPlayState, 'running')[0] === 'paused';
}
