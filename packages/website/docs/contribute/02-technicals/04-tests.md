---
slug: /contribute/tests
---

# Tests

<p className="text-xl">React Strict DOM relies on lots of tests and lots of test coverage across platforms.</p>

## Public API tests

The public API is the default test surface. This allows the project to quickly incorporate large, under-the-hood changes while minimizing regressions.

By default, Jest unit tests are run for **both web and native**. Platform-specific tests are defined as follows:

* Files with `*.native.js` extension are run only using a React Native mock (Node.js).
* Files with `*.node.js` extension are run only using Node.js.
* Files with `*.web.js` are run only on web (jsdom).

React Strict DOM relies heavily on snapshot tests to monitor the trees that are rendered on web and native.

## Internal API tests

Certain internal APIs may require additional test coverage. Use a `__tests__` directory co-located with the internal module.

## Visual regression tests

The Expo app is the test bed for the React Strict DOM end-to-end developer and user experience. It is used to manually inspect potential visual and behavioral regressions.

Expo currently lacks built-in integrations for React Strict DOM, but the goal of the app is to drive improvements in Expo and Metro so that new cross-platform apps can more easily be built and deployed in the future.

## Performance benchmarks

The `benchmarks` package monitors web and native for regressions. The benchmarks are automatically run and compared with the base branch for each Pull Request submitted on GitHub. Platforms are only measured if the Pull Request changes their bundle, or changes the benchmarks. A comment on the Pull Request lists the results that got better or worse, followed by the full results.

* **size**: The size of the published bundles.
* **perf**: The time taken to mount and update individual elements, and a whole screen. On native, it also includes the time taken to load React Strict DOM and to create the styles of the screen.
* **memory**: The memory retained and allocated by mounting the same tests and, on native, by loading them. On native, it also includes the number of native nodes that are created or updated by mounting and by updating.

The `perf` and `memory` benchmarks use the production builds of React DOM and of React Native's Fabric renderer. They run in Node.js. The JIT compiler is turned off for native, to better emulate the Hermes runtime used by React Native, and is on for web, as it is in browsers. The DOM and the native side of React Native are mocked, so the results only include the cost of JavaScript and not the cost of layout or drawing. The memory results barely change between runs, which makes them the best way to find small regressions. They do change between versions of Node.js, so only compare results from the same version.
