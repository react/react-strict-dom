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

export default function CombinedTransformDemo({ color }) {
  const translateX = Animation.useValue(0);
  const translateY = Animation.useValue(0);
  const scale = Animation.useValue(1);
  const rotate = Animation.useValue(0);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const rotateInterpolated = Animation.interpolate(rotate, {
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg']
  });

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.parallel([
        Animation.timing(translateX, { toValue: 25, duration: 700 }),
        Animation.timing(translateY, { toValue: -18, duration: 700 }),
        Animation.timing(scale, { toValue: 1.25, duration: 700 }),
        Animation.timing(rotate, { toValue: 1, duration: 700 })
      ]),
      Animation.parallel([
        Animation.timing(translateX, { toValue: 0, duration: 700 }),
        Animation.timing(translateY, { toValue: 0, duration: 700 }),
        Animation.timing(scale, { toValue: 1, duration: 700 }),
        Animation.timing(rotate, { toValue: 0, duration: 700 })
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
            transform: [
              { translateX },
              { translateY },
              { scale },
              { rotate: rotateInterpolated }
            ]
          }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Animating...' : 'Combined Transform'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 50,
    height: 50,
    backgroundColor: '#10B981',
    borderRadius: 12
  }
});
