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

export default function SequenceDemo({ color }) {
  const translateX = Animation.useValue(0);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.timing(translateX, { toValue: 60, duration: 350 }),
      Animation.timing(translateX, { toValue: -60, duration: 700 }),
      Animation.timing(translateX, { toValue: 0, duration: 350 })
    ]).start(() => {
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <animated.div
          animatedStyle={{ transform: [{ translateX }] }}
          style={styles.box}
        />
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Moving...' : 'Move in Sequence'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  box: {
    width: 55,
    height: 55,
    backgroundColor: '#14B8A6',
    borderRadius: 12
  }
});
