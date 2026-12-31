/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { animated, Animation } from 'react-strict-animated';

/**
 * Elements with animated styles. Each is given a number, and mounts with that
 * value. When the number changes, the element either sets or animates its values
 * without waiting for another render.
 */

function useUpdate(value, update) {
  const previousValue = React.useRef(value);
  React.useLayoutEffect(() => {
    if (previousValue.current !== value) {
      previousValue.current = value;
      update(value);
    }
  });
}

function AnimatedElement({ update, value }) {
  const opacity = Animation.useValue(value);
  const translateX = Animation.useValue(value);
  const scale = Animation.useValue(value);
  const animatedStyle = React.useMemo(
    () => ({ opacity, transform: [{ translateX }, { scale }] }),
    [opacity, scale, translateX]
  );
  useUpdate(value, (toValue) => {
    update({ opacity, scale, translateX }, toValue);
  });
  return <animated.div animatedStyle={animatedStyle} />;
}

const transformNames = ['translateX', 'translateY', 'scale'];
const identity = { inputRange: [0, 1], outputRange: [0, 1] };

function createInterpolatedStyle(value, { depth, transforms }) {
  const nodes = Array.from({ length: transforms }, () => {
    let node = value;
    for (let i = 0; i < depth; i += 1) {
      node = Animation.interpolate(node, identity);
    }
    return node;
  });
  return {
    opacity: nodes[0],
    transform: nodes.map((node, i) => ({
      [transformNames[i % transformNames.length]]: node
    }))
  };
}

function InterpolatedElement({ depth, transforms, value: initialValue }) {
  const value = Animation.useValue(initialValue);
  const animatedStyle = React.useMemo(
    () => createInterpolatedStyle(value, { depth, transforms }),
    [depth, transforms, value]
  );
  useUpdate(initialValue, (nextValue) => {
    value.setValue(nextValue);
  });
  return <animated.div animatedStyle={animatedStyle} />;
}

function setValues(values, value) {
  values.opacity.setValue(value);
  values.translateX.setValue(value);
  values.scale.setValue(value);
}

function startTiming({ opacity }, toValue) {
  Animation.timing(opacity, { duration: 500, toValue }).start();
}

function startSpring({ translateX }, toValue) {
  Animation.spring(translateX, { friction: 7, tension: 40, toValue }).start();
}

function startParallel({ opacity, scale, translateX }, toValue) {
  Animation.parallel([
    Animation.timing(opacity, { duration: 400, toValue }),
    Animation.spring(translateX, { tension: 50, toValue }),
    Animation.timing(scale, { duration: 300, toValue })
  ]).start();
}

function startSequence({ opacity, scale, translateX }, toValue) {
  Animation.sequence([
    Animation.timing(opacity, { duration: 200, toValue }),
    Animation.spring(translateX, { tension: 60, toValue }),
    Animation.timing(scale, { duration: 250, toValue })
  ]).start();
}

export const animatedElements = {
  'animated.div': (i) => <AnimatedElement update={setValues} value={i} />,
  'animated.div with 3 transforms, 2 interpolations each': (i) => (
    <InterpolatedElement depth={2} transforms={3} value={i} />
  ),
  'animated.div with 12 transforms, 8 interpolations each': (i) => (
    <InterpolatedElement depth={8} transforms={12} value={i} />
  )
};

// The update is a whole animation, from when it starts to when it finishes. The
// work done by the browser or native code to run it isn't included.
export const animations = {
  'Animation.timing': (i) => <AnimatedElement update={startTiming} value={i} />,
  'Animation.spring': (i) => <AnimatedElement update={startSpring} value={i} />,
  'Animation.parallel': (i) => (
    <AnimatedElement update={startParallel} value={i} />
  ),
  'Animation.sequence': (i) => (
    <AnimatedElement update={startSequence} value={i} />
  )
};
