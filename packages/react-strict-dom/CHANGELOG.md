# Changelog

## Unreleased

### Breaking changes

* [Native] Requires `react-native >=0.88.2`. The previous minimum was 0.79.5.
* [Native] `compat.native` only passes a `ref` to its function if it was given one. Code that calls `nativeProps.ref` should use `nativeProps.ref?.(node)`. This doesn't affect `as="input"` and `as="textarea"`, which always pass a `ref`.
* [Native] Tests that mock `useColorScheme` or `useWindowDimensions` to change styles need to mock `Appearance` and `Dimensions` instead.
* [Native] CSS variable names are no longer converted to camelCase, and must match exactly, as on web. `var(--root-color)` doesn't find a variable named `--rootColor`.
* [Native] Names in the `customProperties` of `contexts.ThemeProvider` must include the `--` prefix, e.g., `{ '--rootColor': 'red' }` instead of `{ rootColor: 'red' }`.
* The types of event handlers are no longer `any`. Handlers that expect a different type of event, such as `React.ChangeEvent`, are now errors. Events that differ between web and native, such as pointer events, are `unknown`.

### New features

* Publish `react-strict-animated`, a new package for animations that are controlled from JavaScript, on web and native. It supports a subset of React Native's `Animated` API.
* [Native] `textDecorationColor` and `textDecorationStyle` work on Android.
* [Native] Add support for `css.types`.
* Export the `StyleTypes` type.
* Export the types of events, such as `StrictClickEvent` and `StrictChangeEvent`.
* Add support for `aria-description`. It is the `accessibilityHint` on native.
* [Native] Add support for `aria-pressed` and `aria-current`.
* [Native] Add support for `outline*` styles in stable releases of React Native.
* [Native] `css.create` accepts `fill`, `stroke`, and related SVG properties, so that they can be passed to SVG libraries using `compat.native`.
* [Native] `css.defineVars` supports variables with fixed names. A key that starts with `--` is used as the name, as on web.
* [Native] Polyfill `light-dark()`, and the `colorScheme` style that it depends on. If `colorScheme` isn't set, it uses the color scheme of the app.
* [Native] Polyfill `currentcolor`. It can't be used within a longer value, such as `boxShadow`.
* [Native] Polyfill `calc()`. Percentages can't be combined with other units, except for `px` in `translateX()` and `translateY()`. Other units can't be combined within a longer value, such as `boxShadow`.
* [Native] `compat.native` accepts `styleProps`, for native components with other props that are styles or come from styles, such as the `contentContainerStyle` of `ScrollView`.
* [Native] Polyfill CSS animations. `css.keyframes` and the `animation*` properties work on native.
* [Native] Add an Expo config plugin that turns on pointer events, which `onPointer*` events and `:hover` and `:active` styles need. Add `"react-strict-dom"` to `plugins` in `app.json` to use it.
* [Native] Links open their `href` using `Linking`. Call `event.preventDefault()` in `onClick` to handle a link in the app instead, e.g., with a router. Relative URLs don't open.
* [Web] The Babel preset accepts `aliases`, so that files using `css.defineVars` and `css.defineConsts` can be imported using aliases such as `@/*`.

### Fixes

* An `undefined` style value is ignored, instead of replacing the value from an earlier style.
* [Web] Update StyleX packages to 0.19.2.
  * Style functions can return `undefined` for a property without logging an error.
  * When several media queries in a `css.create` style match, the last one wins. The winner used to depend on the values of the styles.
  * When several matching media queries set the same variable, larger `min-width` and smaller `max-width` pixel values win, and other queries win over both. The winner used to depend on the variable's values, and still does between two of those other queries.
  * With CSS layers, variables are always inside a layer, so unlayered CSS overrides them.
  * Pseudo-classes nested in a pseudo-element now apply to the element, e.g., `:focus::placeholder`.
  * Numeric values of `fontSizeAdjust` and `zoom` no longer have `px` added.
  * With the `debug` option, class names no longer include the name of the property. With the `dev` option, elements have a class with the name of each style, e.g., `App__styles.root`.
* [Web] CSS files that are built at the same time all include the extracted styles.
* [Web] Extracted styles are removed when a file is deleted or no longer has any, without restarting the dev server.
* [Web] Files that Babel is configured to ignore no longer fail the build.
* [Web] Cache extracted styles on disk when using Turbopack in development, so that a rebuild only transforms the files that changed.
* [Native] When several media queries match, `prefers-color-scheme: dark` now wins if it is last, as on web.
* [Native] `@media screen` queries now match, and `@media not` inverts the whole query.
* [Native] All supported media queries work in `css.defineVars` and `css.createTheme`, including nested queries. Only `prefers-color-scheme: dark` used to work, and variables with any other query were unset in dark mode.
* [Native] `prefers-reduced-motion` styles no longer wait until after the first render of every element.
* [Native] `css.defineVars` keys can contain hyphens.
* [Native] Text with interpolated values is rendered in elements such as `html.div`, e.g., `<html.div>Count: {count}</html.div>`.
* [Native] Text defaults to `overflow: 'visible'`, as on web, so that it isn't clipped if it's larger than its `lineHeight`.
* [Native] `rem` and `em` text is no longer scaled twice by the font size setting of the device. `em` styles that aren't for text, such as `padding`, are now always scaled.
* [Native] `textShadow` supports negative and decimal lengths, and the color can be first.
* [Native] `matrix()` transforms include the translation.
* [Native] `:active` styles are removed when the pointer leaves the element.
* [Native] `html.img` no longer fades in on Android.
* [Native] `html.button` can be pressed on Android after `disabled` is removed.
* [Native] `html.input` keeps focus when Enter is pressed, if it has `onKeyDown` and `enterKeyHint="next"`, so that the keyboard stays open while focus moves to another input.
* [Native] Elements with the role of a single item, such as `img` or `switch`, are exposed to screen readers. Roles that can contain controls, such as `heading`, are exposed if they only contain text.
* [Native] `textAlign` values `start` and `end` follow the layout direction in Android text inputs.
* [Native] `left` and `right` now override `inset` and `insetInline`, as on web.
* [Native] Logical inset, margin and border radius styles can now be used in `transitionProperty`.
* [Native] CSS transitions match browsers more closely.
  * Interrupted transitions start from the value on the screen, and reversed transitions take less time.
  * Each property has its own transition, so changing one doesn't end the others.
  * `ease` and `ease-in-out` use the right curves, `ease` is the default, and `steps()` is supported.
  * `transitionProperty` defaults to `all`, and `all` applies to every property that can be interpolated, not only `opacity` and `transform`. Shorthands such as `margin` apply to their longhands.
  * There is no transition without a `transitionDuration` or `transitionDelay`. The duration used to be 16ms.
  * Properties can have different durations, delays, and timing functions. Delays can be negative.
  * Percentages in `transform` are animated, `opacity`, `transform`, and `backgroundColor` can be added or removed, and values that can't be interpolated, such as `auto`, no longer result in invalid styles.
  * Text that inherits a style with a transition, such as `color`, is animated.
* [Native] `inherit` and `unset` are ignored if there is no value to inherit, instead of being passed to React Native.
* [Native] `contexts.ThemeProvider` adds to the variables from `css.defineVars` and outer providers, instead of replacing them.
* [Native] Variables from `css.defineVars` are found within themes that were rendered before the variables were defined, e.g., by a lazily-loaded module.
* [TypeScript] The published types no longer contain errors when `skipLibCheck` is `false`.
* [TypeScript] Themes can be passed to `style`.
* [TypeScript] Optional props accept `undefined` when using `exactOptionalPropertyTypes`.
* [TypeScript] `html.select` accepts `disabled`.
* [TypeScript] Add `@types/react` as an optional peer dependency, so that package managers with strict dependencies, such as pnpm, can resolve the types of React.
* The type parameters of the `Styles` and `StyleTheme` types are optional.
* Update to Flow 0.351.0.
* [Native] The types of `compat.native` include `ref`.
* [Native] Reduce the memory used by elements, and the time it takes to mount and update them.
* [Native] `onClick` is called on links that have an `href`.
* [Native] Flex styles, such as `flex: 1`, no longer log an error on an outermost `html.*` element, because its parent is a React Native element.

### Internal

* [Native] `useStrictDOMElement` now wraps the RN host node with `Object.create(node)` and defines only strict-dom overrides as own properties.
* [Native] Replaced every deep import into `react-native/Libraries/*` with the equivalent public `react-native` export.

## 0.0.55 (Jan 9, 2026)

### New features

* [Native] Add support for `autoCapitalize`.
* [Native] Polyfill `setSelectionRange`, `selectionStart`, `selectionEnd` (requires future release of React Native).

### Fixes

* [Native] Ignore rejections from `AccessibilityInfo.isReduceMotionEnabled`

## 0.0.54 (Oct 2, 2025)

### New features

* [Native] Add polyfill for CSS `@media prefers-reduced-motion`.

### Fixes

* [Web] Include `useCSSLayers` in `react-strict-dom/postcss-plugin` options.
* [Web] Update StyleX packages to 0.15.4.
* [Web] Allow implicit `js` or `ts` extensions for `.css` theme files.
* [Native] Fix native `zIndex` error condition.

## 0.0.53 (Oct 1, 2025)

### New features

* [Web] Optimize the style runtime and improve readability of debug strings.

## 0.0.52 (Sep 28, 2025)

### Breaking changes

* Change theme file extension from `stylex` to `css`.
* Use independent postcss plugin.

## 0.0.51 (Sep 28, 2025)

### New features

* [Native] Log an error on native if using `zIndex` without position.

### Fixes

* [Native] Copy DOM APIs from native node to strict ref.
* Update to Flow 0.270.0.

## 0.0.50 (Sep 10, 2025)

### New features

* [Native] Add native polyfill for CSS `willChange`.

## 0.0.49 (Sep 4, 2025)

### Breaking changes

* [Native] Exclude default styles from `<compat.native>`.

## 0.0.48 (Aug 20, 2025)

### Breaking changes

* [Native] Change the accepted values of `<compat.native>` prop `as`.

### Fixes

* [Native] Add error messages for styles that only work on flex children

## 0.0.47 (Aug 12, 2025)

### Fixes

* [Native] Fix polyfill for opacity string value on Android.

## 0.0.46 (Aug 11, 2025)

### Fixes

* [Native] Improve render throughput performance.
* [Native] Move DEV-only checks into `__DEV__` condition.
* [Native] Remove `boxSizing:'content-box'` polyfill.
* [Native] Use ref callback instead of `useImperativeHandle`.

## 0.0.44 (Aug 3, 2025)

### Fixes

* [Native] Optimize `useStyleProps` internals.
* [Native] Optimize `processStyle` internals.
* [Native] Optimize `useCustomProperties` internals.
* [Native] Don't overwrite `getBoundingClientRect`.
* [Native] Fix viewport scaling of numeric `fontSize`.

## 0.0.43 (Jul 27, 2025)

### New features

* [Native] Add experimental support for setting a custom viewport width. See #344

### Fixes

* [Native] Improve e2e performance ~3% by avoiding JS APIs that are more costly in Hermes.
* [Native] Remove `display:flex` warning for flex item properties.

## 0.0.42 (Jul 23, 2025)

### Fixes

* [Native] Revert "Use built-in React Native support for logical CSS"

## 0.0.41 (Jul 17, 2025)

### New features

* [Native] Add support for CSS `backgroundImage` gradients on native.

### Fixes

* [Native] Add flexbox error logging.

## 0.0.40 (Jul 11, 2025)

### Fixes

* Fix props for `<select>` and `<option>` elements.
* [Native] Remove use of `Animated.delay` and `sequence` for CSS transition polyfill.
* [Native] Revert shared `Animated.Value` amongst transitions

## 0.0.39 (Jul 4, 2025)

### Fixes

* Include `postcss-plugin` files in published package.

## 0.0.38 (Jul 3, 2025)

### Breaking changes

* Requires React 19 and React Native 0.79.5.
* [Native] Requires [manually adding `data-layoutconformance="strict"` wrapper](https://facebook.github.io/react-strict-dom/learn/setup/#app-files) to opt-in to W3C layout on native.
* [Web] Requires use of `react-strict-dom/postcss-plugin` instead of separate `postcss-react-strict-dom` package for CSS extraction.

### New features

* Add support for `css.defineConsts`.
* [Web] Uses `@stylexjs/stylex` to 0.14.
* [Native] Uses built-in React Native support for logical CSS; improves performance.

### Fixes

* [Native] Share the same `Animated.Value` amongst transitions that happen in the same commit.
* [Web] Fix `babel-plugin` variable renaming edge case.

## 0.0.37 (Jun 27, 2025)

### New features

* [Native] Polyfill experimental `spring()` CSS transition timing function.

### Fixes

* [Native] Do not set `userSelect:auto` on text elements by default (fix for Android).
* [Native] Fix opacity on Android when value is string

## 0.0.36 (Jun 10, 2025)

### Fixes

* Allow `name` attribute for `input`, `select`, `textarea` elements.
* Update StyleX to 0.13.1.

## 0.0.35 (May 9, 2025)

### Fixes

* Add support for TypeScript integrations by defining types exports.
* [Native] Add default accessibility roles to native elements.

## 0.0.34 (Jan 21, 2025)

### Fixes

* [Native] Fix default value of `alignContent` on native.

## 0.0.33 (Jan 7, 2025)

### Fixes

* Add missing babel dependencies to react-strict-dom `package.json`.

## 0.0.32 (Dec 23, 2024)

### Breaking changes

* The babel preset options now include `platform`, allowing the preset to be used safely on non-web builds.

## 0.0.29 (Nov 11, 2024)

### New features

* Add support for `mark` element.
* [Native] Add `compat` API to wrap React Native elements.

### Fixes

* Remove `ref` reads during render in CSS transition polyfill.

## 0.0.28 (Oct 9, 2024)

### Breaking changes

* React Strict DOM now uses Node.js package exports.
* [Web] The babel plugin has been replaced with a babel preset. Installing StyleX is no longer required.

### New features

* [Native] Use native `boxSizing` implementation if available. This improve style merging performance by 30-40%.
* [Web] Style themes and merging now works the same as native. Style extraction is better optimized.
* [Web] Style extraction is better optimized.

## 0.0.27 (Sep 16, 2024)

### New features

* [Native] Allow use of `outline-*` styles on native (new React Native support).

### Fixes

* [Native] Fix support for `%` translate transforms.

## 0.0.26 (Sep 05, 2024)

### Fixes

* Bump `react-native@>=0.75.2` and `stylex@0.7.5`.
* [Native] Allow text-decoration-* styles to be inherited.

## 0.0.25 (Aug 27, 2024)

### Fixes

* Build RSD using jsx automatic runtime.
* [Native] ~2% reduction in render time by replacing `View` with `ViewNativeComponent`.
* [Native] ~5% reduction in render time by separating polyfill logic required by specific native components.
* [Native] Big improvement to update performance by prevent avoidable re-renders of `html.div`.

## 0.0.24 (Aug 16, 2024)

### Fixes

* Fix TypeScript types generation.
* [Native] Polyfill logical `textAlign`.
* Removes `StrictHTMLElement` and other strict instance types. Use `HTMLElement` and other DOM types.

## 0.0.23 (Aug 8, 2024)

### New features

* [Native] Allow CSS `isolation` property.
* [Native] Polyfill the `inherit` and `unset` CSS keywords for inherited properties.
* [Native] Polyfill CSS `:focus` and `:active` pseudo-state.

### Fixes

* [Native] Add missing elements to DOM -> Native mapping
* [Native] Fix `<blockquote>` polyfill

## 0.0.22 (Jul 31, 2024)

### Fixes

* Add `value` to prop types for `li` element.
* [Native] Improve scope of CSS transitions support to include adding transitions to mounted elements during React updates.

## 0.0.21 (Jul 22, 2024)

### New features

* [Web] Add babel plugin `debug` flag to add sourceMap info to rendered elements.

### Fixes

* [Native] Fix inheritance of em-based lineHeight.

## 0.0.20 (Jul 19, 2024)

### Fixes

* [Native] Refactor `createStrictDOMComponent` to forward only supported props to React Native.
* [Native] Minor refactor of native types.

## 0.0.19 (Jul 15, 2024)

### Fixes

* [Native] Add missing dev warning for CSS transitions polyfill
* [Native] Fix CSS `em` units polyfill on non-text elements.
* [Native] Fix CSS length unit polyfill when using non-inherited `fontSize`.

## 0.0.18 (Jul 4, 2024)

### Fixes

* [Native] Skip animation setup for elements with no style transitions.
* [Native] Remove invalid style properties from allowed shortforms.

## 0.0.17 (Jun 26, 2024)

### New features

* Update to StyleX 0.7.0.
* [Native] Add support for experimental React Native style implementations of `boxShadow`, `filter`, and `mixBlendMode`.

### Fixes

* [Native] Fix styling of native `<TextInput>`.
* [Native] Fix hack that auto-wraps string children of `<View>`.
* [Native] Fix style inheritance and themes for auto-wrapped string children.

## 0.0.16 (Jun 24, 2024)

### Optimizations

* [Native] Add memoization to `css-mediaquery` parser.
* [Native] [Improve performance](https://github.com/facebook/react-strict-dom/pull/149#issuecomment-2184250856) of `css.props` by 1.25-1.35x.

### New features

* [Native] Add support for dark `color-scheme` styles.
* [Native] Add support for [Media Queries](https://stylexjs.com/docs/learn/styling-ui/defining-styles/#media-queries-and-other--rules) syntax to StyleX shim.

### Fixes

* [Native] Avoid setting invalid CSS `direction:'auto'` on native elements.
* [Native] Move all dev-time style warnings to the `create` step.
* [Native] Fix support for CSS `letterSpacing`.

## 0.0.15 (Jun 17, 2024)

### Fixes

* [Native] [Improve performance](https://github.com/facebook/react-strict-dom/pull/140#issuecomment-2171040691) of `css.create` with polyfills by 5-15x.
* [Native] [Improve performance](https://github.com/facebook/react-strict-dom/pull/140#issuecomment-2171040691) of `css.props` with polyfills by 1.1-1.15x.
* [Native] CSS variable validation errors are now dev-only.

## 0.0.14 (Jun 13, 2024)

### Fixes

* Fix `readOnly` and `required` types for `<input>` props.
* [Native] Fix text truncation ellipsis on Android ([#137](https://github.com/facebook/react-strict-dom/issues/137)).
* [Native] Remove unused modules.

## 0.0.13 (Jun 7, 2024)

### Fixes

* [Native] Fix `fontSize` and `lineHeight` style inheritance polyfills.
* [Native] Reduce number of Context Providers rendered by default.
* [Native] Add display names for Context Providers.
* [Native] Avoid duplicate console messages.

## 0.0.12 (Jun 3, 2024)

### New features

* [Native] Add support for `css.defineVars` object values ([#129](https://github.com/facebook/react-strict-dom/issues/129)).

### Fixes

* [Native] Avoid creating copies of `customProperties` ([#127](https://github.com/facebook/react-strict-dom/issues/127)).
* [Native] Remove `console` log messages from prod builds ([#126](https://github.com/facebook/react-strict-dom/issues/126)).

## 0.0.11 (May 17, 2024)

### Fixes

* [Native] Fix CSS `transform` style processing ([#124](https://github.com/facebook/react-strict-dom/issues/124)).

## 0.0.10 (May 9, 2024)

* Remove eslint-plugin package ([#89](https://github.com/facebook/react-strict-dom/issues/89)).

### New features

* [Native] Log error for shortform CSS properties with invalid values.
* [Native] Polyfill CSS `caretColor` support on Android.
* [Native] Polyfill CSS `placeContent` support.

### Fixes

* [Native] Fix `fontFamily` warning for `<code>` on Android.
* [Web] Fix `<strong>` font-weight reset.
* [Web] Remove legacy `ThemeContext` from DOM exports.

## 0.0.9 (Apr 29, 2024)

### Fixes

* [Native] Fix polyfill for CSS units when value is negative ([#108](https://github.com/facebook/react-strict-dom/pull/108)).
* [Native] Simplify 'dir' prop handling.
* [Native] Fix polyfill for CSS unitless lineHeight ([#106](https://github.com/facebook/react-strict-dom/pull/106)).
* [Native] Relax the Flow types for props.

## 0.0.8 (Apr 18, 2024)

### Fixes

* [Native] Further refinement of log, warn, error messaging.
* [Native] Fix typos in names of `{row,column}Gap` properties ([#97](https://github.com/facebook/react-strict-dom/pull/97)).
* Fix `html` types across DOM and native ([#98](https://github.com/facebook/react-strict-dom/pull/98)).
* Fix TypeScript types for `StrictHTMLCollection` ([#99](https://github.com/facebook/react-strict-dom/pull/99)).

## 0.0.7 (Apr 17, 2024)

### New features

* [Native] Polyfill CSS `::placeholder` support ([#96](https://github.com/facebook/react-strict-dom/pull/96)).
* Update `@stylexjs/stylex`` 0.6.0 ([#93](https://github.com/facebook/react-strict-dom/pull/93)).
* Export Element types from package ([#90](https://github.com/facebook/react-strict-dom/pull/90)).

### Fixes

* Fix for Android to convert style string '0' to number ([#91](https://github.com/facebook/react-strict-dom/pull/91)).
* Fix textarea `verticalAlign` styles not being applied ([#95](https://github.com/facebook/react-strict-dom/pull/95)).

## 0.0.6 (Apr 11, 2024)

### Fixes

* [Native] Provide structured error/warn messages ([#86](https://github.com/facebook/react-strict-dom/pull/86)).
* [Native] Polyfill click event stopPropagation & preventDefault ([#81](https://github.com/facebook/react-strict-dom/pull/81)).
* [Native] Ignore more properties in eslint-plugin.
* [Native] Fix `gap` property names in eslint-plugin  ([#85](https://github.com/facebook/react-strict-dom/pull/85)).
* Avoid inexact Flow object types ([#82](https://github.com/facebook/react-strict-dom/pull/82)).

## 0.0.5 (Apr 4, 2024)

### Fixes

* Workaround to allow arbitrary `data-*`` types with Flow ([#75](https://github.com/facebook/react-strict-dom/pull/75)).
* [Native] Fix `html.img`` event bug in Fabric ([#72](https://github.com/facebook/react-strict-dom/pull/72)).
* [Native] Fix `eslint-plugin`` inconsistent module syntax ([#74](https://github.com/facebook/react-strict-dom/pull/74)).

## 0.0.4 (Mar 25, 2024)

### New features

* [Native] Add `del`, `ins`, `kbd`, `s`, `u` semantic elements ([#57](https://github.com/facebook/react-strict-dom/pull/57)).

## 0.0.3 (Mar 10, 2024)

### New features

* TypeScript support ([#36](https://github.com/facebook/react-strict-dom/pull/36)).
* [Native] Improved CSS Custom Property support ([#44](https://github.com/facebook/react-strict-dom/pull/44)).

## 0.0.2 (Feb 26, 2024)

### Optimizations

* [Web] Add babel plugin to optimize web output ([#29](https://github.com/facebook/react-strict-dom/pull/29)).

### New features

* [Native] Partial polyfill for CSS `visibility` ([#35](https://github.com/facebook/react-strict-dom/pull/35)).

## 0.0.1 (Feb 20, 2024)

* Initial release.
