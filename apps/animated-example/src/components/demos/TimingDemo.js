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

export default function TimingDemo({ color }) {
  const opacity = Animation.useValue(0.3);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.timing(opacity, { toValue: 1, duration: 500 }),
      Animation.timing(opacity, { toValue: 0.3, duration: 500 })
    ]).start(() => {
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div animatedStyle={{ opacity }} style={styles.box} />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Animating...' : 'Fade In/Out'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 70,
    height: 70,
    backgroundColor: '#3B82F6',
    borderRadius: 12,
    opacity: 0.3
  }
});
