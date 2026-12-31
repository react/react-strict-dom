# react-strict-animated

Animations for [React Strict DOM](https://github.com/react/react-strict-dom) that are controlled from JavaScript, on web and native. It supports a subset of React Native's [`Animated`](https://reactnative.dev/docs/animated) API, using the Web Animations API on web and the native driver on native.

React Strict DOM supports CSS transitions and animations on both platforms. Use this package for what they can't do, such as springs, sequences, and animations that are started or stopped from JavaScript.

## Installation

```
npm install react-strict-animated react-strict-dom
```

On web, this package has to be compiled along with your own code, like any package that uses React Strict DOM. Follow the [environment setup](https://react.github.io/react-strict-dom/learn/setup/) for your framework, and:

1. Add `node_modules/react-strict-animated/dist/web/*.js` to the `include` option of `react-strict-dom/postcss-plugin`.
2. If your bundler doesn't compile `node_modules` with Babel (e.g., Vite and Next.js), add `react-strict-animated` to the packages that it compiles with `react-strict-dom/babel-preset`.

Nothing else is needed on native.

## Example

```jsx
import { css } from 'react-strict-dom';
import { animated, Animation } from 'react-strict-animated';
import { useEffect } from 'react';

const styles = css.create({
  box: {
    backgroundColor: 'blue',
    height: 100,
    width: 100
  }
});

export default function Box() {
  const progress = Animation.useValue(0);

  useEffect(() => {
    const animation = Animation.spring(progress, { toValue: 1 });
    animation.start();
    return () => animation.stop();
  }, [progress]);

  const translateX = Animation.interpolate(progress, {
    inputRange: [0, 1],
    outputRange: [0, 200]
  });

  return (
    <animated.div
      animatedStyle={{ opacity: progress, transform: [{ translateX }] }}
      style={styles.box}
    />
  );
}
```

## API

### `animated`

`animated.div`, `animated.img` and `animated.span` accept the same props as the matching `html` elements, and `animatedStyle`:

- `opacity`: a number or an animated value.
- `transform`: an array of transforms, each with one of `perspective`, `rotate`, `rotateX`, `rotateY`, `rotateZ`, `scale`, `scaleX`, `scaleY`, `skewX`, `skewY`, `translateX` or `translateY`.

### `Animation`

| Function | |
| :--- | :--- |
| `useValue(initialValue)` | A hook that returns an animated value. Call `value.setValue(number)` to change it without an animation. |
| `interpolate(value, config)` | Maps a value to a range of numbers or strings, e.g., `'0deg'` to `'90deg'`. Options are `inputRange`, `outputRange`, `easing`, `extrapolate`, `extrapolateLeft` and `extrapolateRight`. |
| `timing(value, config)` | Animates a value over time. Options are `toValue`, `duration`, `delay` and `easing`. |
| `spring(value, config)` | Animates a value with a spring. Options are `toValue`, `delay`, `velocity`, `overshootClamping`, `restDisplacementThreshold`, `restSpeedThreshold`, and one of `stiffness`/`damping`/`mass`, `tension`/`friction` or `bounciness`/`speed`. |
| `delay(time)` | Waits for a number of milliseconds. |
| `sequence(animations)` | Runs animations one after another. |
| `parallel(animations, config)` | Runs animations at the same time. If one is stopped then all are stopped, unless `stopTogether` is `false`. |

Animations have `start(callback)`, `stop()` and `reset()` functions. The callback receives `{ finished }`, which is `false` if the animation was stopped.

`easing` is a function that maps a number from 0 to 1, e.g., `(t) => t * t`. The default for `timing` is to ease in and out.

## License

react-strict-animated is MIT licensed.
