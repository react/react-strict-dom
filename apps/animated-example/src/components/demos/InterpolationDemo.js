/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css } from 'react-strict-dom';
import { animated, Animation } from 'react-strict-animated';
import { DemoButton, DemoStage } from '../DemoControls';

export default function InterpolationDemo({ color }) {
  const progress = Animation.useValue(0);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const rotate = Animation.interpolate(progress, {
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const scale = Animation.interpolate(progress, {
    inputRange: [0, 0.5, 1],
    outputRange: [1, 1.25, 1]
  });

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.timing(progress, {
      toValue: 1,
      duration: 1200
    }).start(() => {
      progress.setValue(0);
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div
          animatedStyle={{ transform: [{ rotate }, { scale }] }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Interpolating...' : 'Interpolate'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 55,
    height: 55,
    backgroundColor: '#EC4899',
    borderRadius: 12
  }
});
