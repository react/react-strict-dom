/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import type {
  CompositeAnimation,
  ReactNativeStyle
} from '../../types/renderer.native';
import type { AnimationState } from './styleAnimation';

import * as React from 'react';
import * as ReactNative from '../react-native';

import { errorMsg, warnMsg } from '../../shared/logUtils';
import {
  getInitialValue,
  list,
  normalizeProperty,
  time
} from '../css/interpolation';
import { getEasing } from '../css/timingFunctions';

type EasingFunction = (value: number) => number;

type Spring = Readonly<{
  damping: number,
  mass: number,
  stiffness: number,
  velocity: number
}>;

type Transition = Readonly<{
  // The interpolated value
  animatedValue: $FlowFixMe,
  from: $FlowFixMe,
  to: $FlowFixMe,
  // If the transition is reversed, the duration is reduced by how much of it has
  // run. See https://drafts.csswg.org/css-transitions/#reversing
  reversingFactor: number,
  reversingStart: $FlowFixMe,
  timer: Timer
}>;

type Transitions = Readonly<{ [key: string]: Transition }>;

// Every element has this state, so it's shared by animations and transitions.
// Each additional hook makes every element slower and use more memory.
export type MotionState = Readonly<{
  animation: AnimationState | void,
  // The style that the next transition starts from
  style: ReactNativeStyle,
  transitions: Transitions
}>;

export type SetMotionState = (
  state: MotionState | ((prevState: MotionState) => MotionState)
) => void;

type TimerConfig = Readonly<{
  delay: number,
  duration: number,
  easing: EasingFunction
}>;

const linear: EasingFunction = (x) => x;

const INPUT_RANGE: ReadonlyArray<number> = [0, 1];

const NO_TRANSITIONS: Transitions = {};

const MOTION_PROPERTIES = /^(animation|transition)/;

// These can look like values that can be interpolated
const DISCRETE_PROPERTIES = /^(fontWeight|fontVariant)$/;

// Children need the values of these properties to find their own styles, so
// 'all' doesn't include them.
const FONT_SIZE_PROPERTIES = /^(fontSize|lineHeight)$/;

const SIDES =
  /(Top|Right|Bottom|Left|Inline|Block|Start|End|Horizontal|Vertical)/g;

/**
 * Runs the transitions that start at the same time with the same timing
 */
class Timer {
  readonly config: TimerConfig;
  readonly spring: Spring | null;
  readonly useNativeDriver: boolean;
  readonly value: ReactNative.Animated.Value = new ReactNative.Animated.Value(
    0
  );
  _isFinished: boolean = false;
  _startTime: number | null = null;

  constructor(
    config: TimerConfig,
    spring: Spring | null,
    useNativeDriver: boolean
  ) {
    this.config = config;
    this.spring = spring;
    this.useNativeDriver = useNativeDriver;
  }

  getElapsed(): number {
    const startTime = this._startTime;
    return startTime != null ? Date.now() - startTime : 0;
  }

  // The native driver doesn't update the value in JS, so it's found using the time
  getProgress(): number {
    const { delay, duration, easing } = this.config;
    const elapsed = this.getElapsed() - delay;
    if (this.isFinished()) {
      return 1;
    }
    if (elapsed <= 0) {
      return 0;
    }
    return this.spring != null
      ? getSpringProgress(this.spring, elapsed / 1000)
      : easing(elapsed / duration);
  }

  // A timer for the rest of the time that uses the JS driver
  getRemaining(): Timer {
    const { delay, duration, easing } = this.config;
    const elapsed = this.getElapsed() - delay;
    if (elapsed <= 0 || this.spring != null) {
      return new Timer(
        { delay: Math.max(0, -elapsed), duration, easing },
        this.spring,
        false
      );
    }
    return new Timer(
      {
        delay: 0,
        duration: duration - elapsed,
        easing: skipEasing(easing, elapsed / duration)
      },
      null,
      false
    );
  }

  isFinished(): boolean {
    const { delay, duration } = this.config;
    return (
      this._isFinished ||
      (this.spring == null &&
        this._startTime != null &&
        this.getElapsed() >= delay + duration)
    );
  }

  start(): void {
    if (this._startTime != null) {
      return;
    }
    this._startTime = Date.now();
    const { config, spring, useNativeDriver, value } = this;
    const animation: CompositeAnimation =
      spring != null
        ? ReactNative.Animated.spring(value, {
            ...spring,
            delay: config.delay,
            toValue: 1,
            useNativeDriver
          })
        : ReactNative.Animated.timing(value, {
            ...config,
            toValue: 1,
            useNativeDriver
          });
    // Animated stops the animation when no element is using the value
    animation.start(() => {
      this._isFinished = true;
    });
  }
}

// Matches the closed-form solution used by Animated.spring()
function getSpringProgress(spring: Spring, t: number): number {
  const { damping, mass, stiffness, velocity } = spring;
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  const omega0 = Math.sqrt(stiffness / mass);
  if (zeta >= 1) {
    return 1 - Math.exp(-omega0 * t) * (1 + (omega0 - velocity) * t);
  }
  const omega1 = omega0 * Math.sqrt(1 - zeta * zeta);
  return (
    1 -
    Math.exp(-zeta * omega0 * t) *
      (((zeta * omega0 - velocity) / omega1) * Math.sin(omega1 * t) +
        Math.cos(omega1 * t))
  );
}

/**
 * Based on https://lists.w3.org/Archives/Public/www-style/2016Jun/0181.html
 * spring(mass, stiffness, damping, initialVelocity)
 */
function parseSpring(timingFunction: string): Spring | null {
  if (!timingFunction.startsWith('spring(')) {
    return null;
  }
  const [str, rest] = timingFunction.slice(7).split(')');
  if (rest == null) {
    errorMsg(
      `spring() timing function of "${timingFunction}" is missing closing parenthesis.`
    );
    return null;
  }
  const values = str === '' ? [] : str.split(',').map(parseFloat);
  let [mass = 1, stiffness = 100, damping = 10] = values;
  const velocity = values[3] ?? 0;
  if (mass <= 0) {
    errorMsg(
      `spring() timing function "mass" must be greater than 0. Received ${mass}. Defaulting to 1.`
    );
    mass = 1;
  }
  if (stiffness <= 0) {
    errorMsg(
      `spring() timing function "stiffness" must be greater than 0. Received ${stiffness}. Defaulting to 100.`
    );
    stiffness = 100;
  }
  if (damping < 0) {
    errorMsg(
      `spring() timing function "damping" must be greater than or equal to 0. Received ${damping}. Defaulting to 10.`
    );
    damping = 10;
  }
  return { damping, mass, stiffness, velocity };
}

/**
 * The rest of a timing function, after some of the time has passed
 */
function skipEasing(easing: EasingFunction, position: number): EasingFunction {
  const start = easing(position);
  const distance = 1 - start || 1;
  return (x) => (easing(position + (1 - position) * x) - start) / distance;
}

function isEqual(a: unknown, b: unknown): boolean {
  return (
    a === b ||
    (a != null &&
      b != null &&
      typeof a === 'object' &&
      typeof b === 'object' &&
      JSON.stringify(a) === JSON.stringify(b))
  );
}

function mapValues(
  property: string,
  from: $FlowFixMe,
  to: $FlowFixMe,
  callback: (from: $FlowFixMe, to: $FlowFixMe) => unknown
): $FlowFixMe {
  return property === 'transform'
    ? from.map((transform: $FlowFixMe, i: number) => {
        const name = Object.keys(transform)[0];
        return { [name]: callback(transform[name], to[i][name]) };
      })
    : callback(from, to);
}

function interpolate(
  property: string,
  from: $FlowFixMe,
  to: $FlowFixMe,
  progress: number
): $FlowFixMe {
  return mapValues(property, from, to, (a, b) =>
    typeof a === 'number'
      ? a + (b - a) * progress
      : (
          new ReactNative.Animated.Value(progress).interpolate({
            inputRange: INPUT_RANGE,
            outputRange: [a, b]
          }) as $FlowFixMe
        ).__getValue()
  );
}

/**
 * The value that is on the screen
 */
function getCurrentValue(
  property: string,
  { from, timer, to }: Transition
): $FlowFixMe {
  const progress = timer.getProgress();
  return progress === 0
    ? from
    : progress === 1
      ? to
      : interpolate(property, from, to, progress);
}

function createTransition(
  property: string,
  from: $FlowFixMe,
  to: $FlowFixMe,
  timer: Timer,
  reversingStart: $FlowFixMe,
  reversingFactor: number
): Transition {
  const animatedValue = mapValues(property, from, to, (a, b) =>
    isEqual(a, b)
      ? b
      : timer.value.interpolate({
          inputRange: INPUT_RANGE,
          outputRange: [a, b]
        })
  );
  return { animatedValue, from, reversingFactor, reversingStart, timer, to };
}

/**
 * Finds which item of 'transitionProperty' applies to a property. The last one is
 * used if there are several.
 */
function getPropertyIndex(
  properties: ReadonlyArray<string>,
  property: string
): number {
  for (let i = properties.length - 1; i >= 0; i--) {
    const name = properties[i];
    if (
      name === property ||
      (name === 'all'
        ? !FONT_SIZE_PROPERTIES.test(property)
        : name === property.replace(SIDES, '') ||
          (name === 'inset' && /^(top|right|bottom|left)$/.test(property)) ||
          (name === 'gap' && /^(row|column)Gap$/.test(property)) ||
          (name === 'flex' && /^flex(Basis|Grow|Shrink)$/.test(property)))
    ) {
      return i;
    }
  }
  return -1;
}

const parsedProperties: Map<unknown, ReadonlyArray<string>> = new Map();

/**
 * The properties that can have a transition. Without 'transitionProperty' it's
 * every property.
 */
export function getTransitionProperties(
  style: ReactNativeStyle
): ReadonlyArray<string> | null {
  const {
    transitionDelay,
    transitionDuration,
    transitionProperty,
    transitionTimingFunction
  } = style;
  if (
    transitionDelay == null &&
    transitionDuration == null &&
    transitionProperty == null &&
    transitionTimingFunction == null
  ) {
    return null;
  }
  // This is called each time an element renders, and there are few values
  let properties = parsedProperties.get(transitionProperty);
  if (properties == null) {
    properties = list(transitionProperty, 'all').map((name) =>
      name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase())
    );
    parsedProperties.set(transitionProperty, properties);
  }
  return properties;
}

export function hasTransition(
  properties: ReadonlyArray<string> | null,
  property: string
): boolean {
  return properties != null && getPropertyIndex(properties, property) !== -1;
}

/**
 * True if there could be transitions of properties that need the JS driver
 */
export function hasLayoutTransition(style: ReactNativeStyle): boolean {
  return (
    getTransitionProperties(style)?.some(
      (name) => name !== 'opacity' && name !== 'transform' && name !== 'none'
    ) === true
  );
}

function canUseNativeDriver(
  property: string,
  from: $FlowFixMe,
  to: $FlowFixMe
): boolean {
  return (
    property === 'opacity' ||
    // React Native 0.89 crashes if the native driver is given percentages
    // https://github.com/react/react-native/issues/61394
    (property === 'transform' && !JSON.stringify([from, to]).includes('%'))
  );
}

function canInterpolate(property: string, value: unknown): boolean {
  return (
    !DISCRETE_PROPERTIES.test(property) &&
    // Inherited colors can be an animated value
    (typeof value !== 'object' || value == null || property === 'transform') &&
    // A unitless 'lineHeight' depends on the font size
    !(property === 'lineHeight' && typeof value === 'string')
  );
}

/**
 * The properties with different values. Animated values are ignored.
 */
function getChanges(
  prevStyle: ReactNativeStyle,
  style: ReactNativeStyle
): ReadonlyArray<string> {
  const changes = [];
  if (prevStyle !== style) {
    for (const property in style) {
      if (
        !MOTION_PROPERTIES.test(property) &&
        !isEqual(prevStyle[property], style[property])
      ) {
        changes.push(property);
      }
    }
    for (const property in prevStyle) {
      if (
        !MOTION_PROPERTIES.test(property) &&
        prevStyle[property] != null &&
        !Object.hasOwn(style, property)
      ) {
        changes.push(property);
      }
    }
  }
  return changes;
}

/**
 * Finds the transitions of an element after its style changed. This follows
 * https://drafts.csswg.org/css-transitions/#starting
 */
function getNextTransitions(
  style: ReactNativeStyle,
  prevStyle: ReactNativeStyle,
  prevTransitions: Transitions,
  properties: ReadonlyArray<string>,
  changes: ReadonlyArray<string>,
  forceJSDriver: boolean
): Transitions {
  const delays = list(style.transitionDelay, '0');
  const durations = list(style.transitionDuration, '0');
  const timingFunctions = list(style.transitionTimingFunction, 'ease');

  const transitions: { [key: string]: Transition } = {};
  let useNativeDriver = !forceJSDriver;

  // Finished transitions are replaced by the value in the style
  for (const property in prevTransitions) {
    const transition = prevTransitions[property];
    if (
      !changes.includes(property) &&
      hasTransition(properties, property) &&
      !transition.timer.isFinished()
    ) {
      transitions[property] = transition;
      useNativeDriver &&= transition.timer.useNativeDriver;
    }
  }

  const starting = [];
  for (const property of changes) {
    const index = getPropertyIndex(properties, property);
    const prev = prevTransitions[property];
    let before: $FlowFixMe =
      prev != null ? getCurrentValue(property, prev) : prevStyle[property];
    let after: $FlowFixMe = style[property];
    if (
      index === -1 ||
      !canInterpolate(property, before) ||
      !canInterpolate(property, after)
    ) {
      continue;
    }
    before ??= after != null ? getInitialValue(property, after) : null;
    after ??= before != null ? getInitialValue(property, before) : null;

    const timingFunction = timingFunctions[index % timingFunctions.length];
    const spring = parseSpring(timingFunction);
    let delay = time(delays[index % delays.length]);
    let duration = Math.max(0, time(durations[index % durations.length]));
    let reversingFactor = 1;
    let reversingStart = before;
    if (
      prev != null &&
      !prev.timer.isFinished() &&
      isEqual(prev.reversingStart, after)
    ) {
      reversingFactor = Math.min(
        1,
        Math.abs(
          prev.timer.getProgress() * prev.reversingFactor +
            1 -
            prev.reversingFactor
        )
      );
      reversingStart = prev.to;
      duration *= reversingFactor;
      delay *= delay < 0 ? reversingFactor : 1;
    }
    if (duration + delay <= 0 && spring == null) {
      continue;
    }

    const values =
      before != null && after != null
        ? normalizeProperty(property, [before, after])
        : null;
    if (values == null) {
      if (__DEV__ && property === 'transform') {
        warnMsg(
          'The number and types of transforms must be the same before and after a transition, and "matrix" is not supported. The transition will not animate.'
        );
      }
      continue;
    }

    let from = values[0];
    const to = values[1];
    let easing = spring == null ? getEasing(timingFunction) : linear;
    // The transition starts as if some of the time has already passed
    const position = delay < 0 && spring == null ? -delay / duration : 0;
    if (position > 0) {
      from = interpolate(property, from, to, easing(position));
      easing = skipEasing(easing, position);
      duration += delay;
    }
    useNativeDriver &&= canUseNativeDriver(property, from, to);
    starting.push({
      config: { delay: Math.max(0, delay), duration, easing },
      from,
      // Properties with the same timing share an animated value
      key: [timingFunction, delay, duration].join(),
      property,
      reversingFactor,
      reversingStart,
      spring,
      to
    });
  }

  // An element can only use one driver. If a transition uses the native driver
  // and it's no longer possible, start again from the current value.
  if (!useNativeDriver) {
    const timers: Map<Timer, Timer> = new Map();
    for (const property in transitions) {
      const transition = transitions[property];
      const { reversingFactor, reversingStart, timer, to } = transition;
      if (timer.useNativeDriver) {
        const nextTimer = timers.get(timer) ?? timer.getRemaining();
        timers.set(timer, nextTimer);
        transitions[property] = createTransition(
          property,
          getCurrentValue(property, transition),
          to,
          nextTimer,
          reversingStart,
          reversingFactor
        );
      }
    }
  }

  const timers: Map<string, Timer> = new Map();
  for (const item of starting) {
    const { config, from, key, property, spring, to } = item;
    const timer = timers.get(key) ?? new Timer(config, spring, useNativeDriver);
    timers.set(key, timer);
    transitions[property] = createTransition(
      property,
      from,
      to,
      timer,
      item.reversingStart,
      item.reversingFactor
    );
  }

  return transitions;
}

export function useMotionState(
  style: ReactNativeStyle
): [MotionState, SetMotionState] {
  return React.useState<MotionState>({
    animation: undefined,
    style,
    transitions: NO_TRANSITIONS
  });
}

export function useStyleTransition(
  style: ReactNativeStyle,
  { animation, style: prevStyle, transitions }: MotionState,
  setMotionState: SetMotionState,
  inheritsAnimation: boolean
): ReactNativeStyle {
  React.useEffect(() => {
    for (const property in transitions) {
      transitions[property].timer.start();
    }
  }, [transitions]);

  const properties = getTransitionProperties(style);
  if (properties == null) {
    if (transitions !== NO_TRANSITIONS) {
      setMotionState({ animation, style, transitions: NO_TRANSITIONS });
    }
    return style;
  }

  const changes = getChanges(prevStyle, style);
  // The CSS animations of the element also use the JS driver in this case
  const forceJSDriver =
    inheritsAnimation ||
    (style.animationName != null && hasLayoutTransition(style));
  if (shouldUpdate(transitions, properties, changes, forceJSDriver)) {
    setMotionState({
      animation,
      style,
      transitions: getNextTransitions(
        style,
        prevStyle,
        transitions,
        properties,
        changes,
        forceJSDriver
      )
    });
    // React immediately renders again with the new state
    return style;
  }

  const {
    /* eslint-disable no-unused-vars */
    transitionDelay: _delay,
    transitionDuration: _duration,
    transitionProperty: _transitionProperty,
    transitionTimingFunction: _timingFunction,
    /* eslint-enable no-unused-vars */
    ...styleWithTransitions
  } = style;
  for (const property in transitions) {
    styleWithTransitions[property] = transitions[property].animatedValue;
  }
  return styleWithTransitions;
}

function shouldUpdate(
  transitions: Transitions,
  properties: ReadonlyArray<string>,
  changes: ReadonlyArray<string>,
  forceJSDriver: boolean
): boolean {
  for (const property in transitions) {
    const { timer } = transitions[property];
    if (
      !hasTransition(properties, property) ||
      (forceJSDriver && timer.useNativeDriver)
    ) {
      return true;
    }
  }
  return changes.some((property) => hasTransition(properties, property));
}
