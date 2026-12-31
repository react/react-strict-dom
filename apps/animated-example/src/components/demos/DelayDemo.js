/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { animated, Animation } from 'react-strict-animated';
import { DemoButton, DemoStage } from '../DemoControls';

export default function DelayDemo({ color }) {
  const opacity1 = Animation.useValue(0.2);
  const opacity2 = Animation.useValue(0.2);
  const opacity3 = Animation.useValue(0.2);
  const [isAnimating, setIsAnimating] = React.useState(false);

  const runAnimation = () => {
    setIsAnimating(true);

    Animation.sequence([
      Animation.parallel([
        Animation.sequence([
          Animation.timing(opacity1, { toValue: 1, duration: 300 }),
          Animation.delay(700)
        ]),
        Animation.sequence([
          Animation.delay(200),
          Animation.timing(opacity2, { toValue: 1, duration: 300 }),
          Animation.delay(500)
        ]),
        Animation.sequence([
          Animation.delay(400),
          Animation.timing(opacity3, { toValue: 1, duration: 300 }),
          Animation.delay(300)
        ])
      ]),
      Animation.parallel([
        Animation.timing(opacity1, { toValue: 0.2, duration: 400 }),
        Animation.timing(opacity2, { toValue: 0.2, duration: 400 }),
        Animation.timing(opacity3, { toValue: 0.2, duration: 400 })
      ])
    ]).start(() => {
      setIsAnimating(false);
    });
  };

  return (
    <>
      <DemoStage>
        <html.div style={styles.row}>
          <animated.div
            animatedStyle={{ opacity: opacity1 }}
            style={styles.circle1}
          />
          <animated.div
            animatedStyle={{ opacity: opacity2 }}
            style={styles.circle2}
          />
          <animated.div
            animatedStyle={{ opacity: opacity3 }}
            style={styles.circle3}
          />
        </html.div>
      </DemoStage>
      <DemoButton color={color} disabled={isAnimating} onClick={runAnimation}>
        {isAnimating ? 'Staggering...' : 'Staggered Fade'}
      </DemoButton>
    </>
  );
}

const styles = css.create({
  row: {
    display: 'flex',
    flexDirection: 'row',
    gap: 16
  },
  circle1: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EF4444'
  },
  circle2: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F59E0B'
  },
  circle3: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#22C55E'
  }
});
