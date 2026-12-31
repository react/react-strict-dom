---
slug: /learn/setup
---

# Expo

<p className="text-xl">Learn how to configure Expo to use React Strict DOM.</p>

## About Expo

[Expo](https://expo.dev/) is a production-grade, cross-platform React framework that is the recommended solution for creating apps with React Strict DOM. The instructions in the rest of this guide are tailored to Expo, but can be adapted by readers to work with other frameworks.

Follow the Expo instructions on how to [create a new project](https://docs.expo.dev/get-started/create-a-project/). React Strict DOM requires use of the latest Expo SDK with the New React Native Architecture enabled. Then follow the steps in the [Installation](/learn/installation) guide to install React Strict DOM.

:::tip

Take a look at the working [example of Expo with React Strict DOM](https://github.com/facebook/react-strict-dom/tree/main/apps/expo-app) on GitHub.

:::

## Babel configuration

Create or modify the `babel.config.js` file as follows. This is used to optimize builds and enables static extraction of CSS for web. Learn how to configure the [babel-preset](/api/babel-preset/) in the API docs.

```js title="babel.config.js"
const reactStrictPreset = require('react-strict-dom/babel-preset');

function getPlatform(caller) {
  // This information is populated by Expo
  return caller && caller.platform;
}

function getIsDev(caller) {
  // This information is populated by Expo
  if (caller?.isDev != null) return caller.isDev;
  // https://babeljs.io/docs/options#envname
  return (
    process.env.BABEL_ENV === 'development' ||
    process.env.NODE_ENV === 'development'
  );
}

module.exports = function (api) {
  // If not using Expo, set these values manually or by other means
  const platform = api.caller(getPlatform);
  const dev = api.caller(getIsDev);

  return {
    plugins: [],
    presets: [
      // Expo's babel preset
      'babel-preset-expo',
      // React Strict DOM's babel preset
      [
        reactStrictPreset,
        {
          debug: dev,
          dev,
          platform
        }
      ]
    ]
  };
};
```

## PostCSS configuration

[PostCSS](https://postcss.org/) is a tool for generating CSS. It's enabled by default in Expo and it's the recommended way to extract React Strict DOM styles to static CSS for web builds. `react-strict-dom/postcss-plugin` can be used to extract styles. Create a `postcss.config.js` file as follows.

```js title="postcss.config.js"
module.exports = {
  plugins: [
    require('react-strict-dom/postcss-plugin')({
      include: [
        // Include source files to watch for style changes
        // Be specific and avoid a non-specific glob like "**/*.{js,jsx}" which could cause major performance issues during build
        'src/**/*.{js,jsx,mjs,ts,tsx}',
        // List any installed node_modules that include UI built with React Strict DOM
        'node_modules/<package-name>/*.js'
      ]
    }),
    require('autoprefixer')
  ]
};
```

## Bundler configuration

[Metro](https://reactnative.dev/docs/metro) is the bundler used by Expo and React Native. It can bundle apps for native and web targets. Create the `metro.config.js` file as follows. Support for [package exports in React Native](https://reactnative.dev/blog/2023/06/21/package-exports-support) is now enabled by default. This step is not necessary for other packagers.

```js title="metro.config.js"
// Learn more https://docs.expo.dev/guides/monorepos
const { getDefaultConfig } = require('expo/metro-config');

// Find the project and workspace directories
const projectRoot = __dirname;

const config = getDefaultConfig(projectRoot);

module.exports = config;
```

TypeScript-based projects should set the following TypeScript compiler options:

```js title="tsconfig.json"
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "customConditions": ["react-native"],
    "moduleResolution": "bundler",
    "moduleSuffixes": [".ios", ".android", ".native", ""]
    "strict": true,
  },
  ...
}
```

## App files

Your app needs to include a CSS file that contains a `@react-strict-dom` directive. This acts as a placeholder that is replaced by the generated CSS during builds.

```css title="strict.css"
/* This directive is used by the react-strict-dom postcss plugin. */
/* It is automatically replaced with generated CSS during builds. */
@react-strict-dom;
```

Next, import the CSS file in the entry file of your app.

```js title="index.js"
// Required for CSS to work on Expo Web.
import './strict.css';
// Required for Fast Refresh to work on Expo Web
import '@expo/metro-runtime';

import { registerRootComponent } from 'expo';
import { App } from './App';

registerRootComponent(App);
```

To enable React Native support for layout that better conforms to W3C standards, you must set `data-layoutconformance="strict"` on the root `html.*` element of your app.

```js title="App.js"
export function App() {
  return (
    <html.div data-layoutconformance="strict">
      {/* The rest of your app component */}
    </html.div>
  );
}
```

## Pointer events

React Native turns off pointer events by default on Android and iOS. Until they are turned on, `onPointer*` event handlers are never called, and `:hover` and `:active` styles have no effect. `onClick` works without them.

:::note

The settings below are internal to React Native, and could change in a future release. They apply to React Native 0.88.

:::

### Expo

Create a [config plugin](https://docs.expo.dev/config-plugins/introduction/) that turns on pointer events when Expo generates the native projects.

```js title="plugins/withPointerEvents.js"
const {
  CodeGenerator,
  withAppDelegate,
  withMainApplication
} = require('expo/config-plugins');

module.exports = function withPointerEvents(config) {
  config = withAppDelegate(config, (config) => {
    config.modResults.contents = CodeGenerator.mergeContents({
      src: config.modResults.contents,
      newSrc: '    RCTSetDispatchW3CPointerEvents(true)',
      tag: 'pointer-events',
      anchor: /let delegate = ReactNativeDelegate\(\)/,
      offset: 0,
      comment: '//'
    }).contents;
    return config;
  });

  config = withMainApplication(config, (config) => {
    config.modResults.contents = CodeGenerator.mergeContents({
      src: config.modResults.contents,
      newSrc:
        '    com.facebook.react.config.ReactFeatureFlags.dispatchPointerEvents = true',
      tag: 'pointer-events',
      anchor: /super\.onCreate\(\)/,
      offset: 1,
      comment: '//'
    }).contents;
    return config;
  });

  return config;
};
```

Add the plugin to the app config.

```json title="app.json"
{
  "expo": {
    "plugins": ["./plugins/withPointerEvents"]
  }
}
```

Then rebuild the native app, e.g., with `npx expo prebuild` followed by `npx expo run:android` or `npx expo run:ios`. Config plugins have no effect in Expo Go, so you need to use a [development build](https://docs.expo.dev/develop/development-builds/introduction/).

### Other React Native apps

If you maintain the native projects yourself, turn on pointer events before React Native starts.

On Android, set `dispatchPointerEvents` in the `onCreate` method of `MainApplication.kt`. The compiler warns that `ReactFeatureFlags` is deprecated, but this setting has no replacement yet.

```kotlin title="MainApplication.kt"
import com.facebook.react.config.ReactFeatureFlags

override fun onCreate() {
  super.onCreate()
  ReactFeatureFlags.dispatchPointerEvents = true
  loadReactNative(this)
}
```

On iOS, call `RCTSetDispatchW3CPointerEvents` in `AppDelegate.swift`.

```swift title="AppDelegate.swift"
import React

func application(
  _ application: UIApplication,
  didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
) -> Bool {
  RCTSetDispatchW3CPointerEvents(true)
  // ...
  return true
}
```

## Platform-specific files

Expo supports [platform-specific extensions](https://docs.expo.dev/router/advanced/platform-specific-modules/#platform-specific-extensions) by default. This allows you to create platform-specific implementations of components, hooks, etc.

Other frameworks will require bundler configuration when building for each platform, so as to resolve files based on their file extensions. For example, web bundles should package `*.web.js` file extensions but not `*.native.js` files. These specific file name suffixes are recommended conventions already used by the React Native ecosystem (see the Expo docs above.)
