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

export default function ParallelDemo({ color }) {
  const translateX = Animation.useValue(0);
  const translateY = Animation.useValue(0);
  const opacity = Animation.useValue(1);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.parallel([
        Animation.timing(translateX, { toValue: 40, duration: 600 }),
        Animation.timing(translateY, { toValue: -25, duration: 600 }),
        Animation.timing(opacity, { toValue: 0.5, duration: 600 })
      ]),
      Animation.parallel([
        Animation.timing(translateX, { toValue: 0, duration: 600 }),
        Animation.timing(translateY, { toValue: 0, duration: 600 }),
        Animation.timing(opacity, { toValue: 1, duration: 600 })
      ])
    ]).start(() => {
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div
          animatedStyle={{
            opacity,
            transform: [{ translateX }, { translateY }]
          }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Moving...' : 'Move Diagonally'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 55,
    height: 55,
    backgroundColor: '#EF4444',
    borderRadius: 12
  }
});
