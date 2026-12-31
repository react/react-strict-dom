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

export default function TransformDemo({ color }) {
  const rotate = Animation.useValue(0);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const rotateInterpolated = Animation.interpolate(rotate, {
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg']
  });

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.timing(rotate, {
      toValue: 1,
      duration: 800
    }).start(() => {
      rotate.setValue(0);
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div
          animatedStyle={{ transform: [{ rotate: rotateInterpolated }] }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Rotating...' : 'Rotate 360°'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 55,
    height: 55,
    backgroundColor: '#F97316',
    borderRadius: 12
  }
});
