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

export default function SpringDemo({ color }) {
  const scale = Animation.useValue(1);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.spring(scale, {
        toValue: 1.4,
        stiffness: 300,
        damping: 10
      }),
      Animation.spring(scale, {
        toValue: 1,
        stiffness: 300,
        damping: 10
      })
    ]).start(() => {
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div
          animatedStyle={{ transform: [{ scale }] }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Bouncing...' : 'Spring Bounce'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 60,
    height: 60,
    backgroundColor: '#8B5CF6',
    borderRadius: 12
  }
});
