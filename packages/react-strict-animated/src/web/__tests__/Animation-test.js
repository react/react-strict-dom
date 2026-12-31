/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict-local
 */

import ParallelAnimation from '../animations/ParallelAnimation';
import SequenceAnimation from '../animations/SequenceAnimation';
import SpringAnimation from '../animations/SpringAnimation';
import TimingAnimation from '../animations/TimingAnimation';

function createManualAnimation() {
  let callback = null;
  const end = (finished: boolean) => {
    const cb = callback;
    callback = null;
    cb?.({ finished });
  };
  return {
    finish: () => end(true),
    reset: jest.fn(),
    start: jest.fn((cb) => {
      callback = cb;
    }),
    stop: jest.fn(() => end(false))
  };
}

function getTimeline(animation, fromValue) {
  animation.generate(fromValue, () => {});
  return animation.getTimeline();
}

describe('Animation (web)', () => {
  describe('timing', () => {
    test('eases in and out by default', () => {
      const values = getTimeline(
        new TimingAnimation({ duration: 16.667 * 4, toValue: 100 }),
        0
      );
      // Values of Easing.inOut(Easing.ease) in React Native
      expect(values[0]).toBeCloseTo(0);
      expect(values[1]).toBeCloseTo(15.768, 1);
      expect(values[2]).toBeCloseTo(50);
      expect(values[3]).toBeCloseTo(84.232, 1);
    });
  });

  describe('spring', () => {
    test('moves in the direction of a positive velocity', () => {
      const values = getTimeline(
        new SpringAnimation({ toValue: 0, velocity: 1000 }),
        0
      );
      expect(values[1]).toBeGreaterThan(0);
    });
  });

  describe('sequence', () => {
    test('can be started again after it finishes', () => {
      const first = createManualAnimation();
      const second = createManualAnimation();
      const onEnd = jest.fn();
      const sequence = SequenceAnimation([first, second]);

      sequence.start(onEnd);
      first.finish();
      second.finish();
      expect(onEnd).toHaveBeenCalledTimes(1);

      sequence.start(onEnd);
      expect(first.start).toHaveBeenCalledTimes(2);
      expect(second.start).toHaveBeenCalledTimes(1);
      first.finish();
      second.finish();
      expect(onEnd).toHaveBeenCalledTimes(2);
      expect(onEnd).toHaveBeenLastCalledWith({ finished: true });
    });
  });

  describe('parallel', () => {
    test('stops every animation when one is stopped', () => {
      const first = createManualAnimation();
      const second = createManualAnimation();
      const onEnd = jest.fn();

      ParallelAnimation([first, second]).start(onEnd);
      first.stop();
      expect(second.stop).toHaveBeenCalledTimes(1);
      expect(onEnd).toHaveBeenCalledWith({ finished: false });
    });

    test('"stopTogether" can be disabled', () => {
      const first = createManualAnimation();
      const second = createManualAnimation();

      ParallelAnimation([first, second], { stopTogether: false }).start();
      first.stop();
      expect(second.stop).not.toHaveBeenCalled();
    });
  });
});
