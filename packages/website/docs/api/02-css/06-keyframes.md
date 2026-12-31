# css.keyframes

<p className="text-xl">How to define animation keyframes.</p>

## Overview

`css.keyframes` defines the steps of a CSS animation. Use the return value as the `animationName` of a style.

```js
import { css } from 'react-strict-dom';

const fadeIn = css.keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 }
});

const styles = css.create({
  root: {
    animationDuration: '300ms',
    animationName: fadeIn
  }
});
```

## API

### Keyframes

The `keyframes` function accepts an object of keyframes. Each key is `from`, `to`, a percentage, or several of these separated by commas. Each value is an object of styles, which can include variables.

```js
const pulse = css.keyframes({
  '0%, 100%': { transform: 'scale(1)' },
  '50%': { transform: 'scale(1.1)' }
});
```

### Multiple animations

Use a template literal to apply more than one animation.

```js
const styles = css.create({
  root: {
    animationDuration: '300ms, 1s',
    animationName: `${fadeIn}, ${slideIn}`
  }
});
```

### Reduced motion

Use a media query to turn off animations for people who prefer reduced motion.

```js
const styles = css.create({
  root: {
    animationDuration: '300ms',
    animationName: {
      default: slideIn,
      '@media (prefers-reduced-motion: reduce)': 'none'
    }
  }
});
```

## Native

Animations are polyfilled with the [Animated](https://reactnative.dev/docs/animated) API of React Native. They have the following differences from web:

* Values can only be animated between the same units, e.g., `0%` and `100%` but not `10px` and `100%`. They can't be animated to or from `auto`.
* Every keyframe must have the same types of transforms, in the same order.
* Properties that can't be interpolated, such as `display`, are ignored in keyframes.
* `animationComposition` is not supported.
* If keyframes have different timing functions, `cubic-bezier()` can't go beyond the values of the keyframes.

### Performance

Animations run on the UI thread, so they aren't affected by work in JavaScript, if every animated property of an element supports it:

* `opacity`, `transform`, `zIndex`, `backgroundColor`, border colors, and border radii.
* In React Native 0.89 or later, also sizes, positions, margins, padding, border widths, flex sizes, and gaps.

Other properties, percentages, and text styles are animated in JavaScript. So are elements that also have a transition of a property other than `opacity` or `transform`.
