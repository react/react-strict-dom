/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import Fabric from 'react-native/Libraries/Renderer/shims/ReactFabric';
import { Text, View } from 'react-native';
import { css, html } from 'react-strict-dom';
import { tokens } from './tokens.css';

// The styles that use calc() have the same properties as the styles that they are
// compared with
const styles = css.create({
  after: {
    opacity: 1,
    transform: 'scale(1)'
  },
  before: {
    opacity: 0,
    transform: 'scale(0.5)'
  },
  calc: {
    padding: 'calc(1rem + 1px)',
    width: 'calc(50vw - 1px)'
  },
  calcVariables: {
    padding: `calc(${tokens.gap} * 2)`,
    width: `calc(${tokens.gap} * 10)`
  },
  hover: {
    backgroundColor: { default: 'white', ':hover': 'gray' },
    padding: 16
  },
  relative: {
    padding: '1rem',
    width: '50vw'
  },
  // A linear transition has the least work to do in React Native
  running: {
    transitionDuration: '200ms',
    transitionProperty: 'opacity, transform',
    transitionTimingFunction: 'linear'
  },
  transition: {
    opacity: 1,
    transitionDuration: '200ms',
    transitionProperty: 'opacity'
  },
  variables: {
    padding: tokens.gap,
    width: tokens.gap
  }
});

const nativeStyles = {
  box: { backgroundColor: 'white', borderRadius: 8, padding: 16, width: 100 },
  text: { color: 'black', fontSize: 14, fontWeight: 'bold' }
};

// The elements that React Strict DOM is compared with. The names are the same on
// every platform, so that the results are in the same row.
export const baselineElements = {
  'Baseline: `View` / `div`': () => <View style={nativeStyles.box} />,
  'Baseline: `Text` / `span`': () => <Text style={nativeStyles.text}>text</Text>
};

export const platformElements = {
  // These styles are resolved by React Strict DOM on native
  'html.div with relative units': () => <html.div style={styles.relative} />,
  'html.div with calc()': () => <html.div style={styles.calc} />,
  'html.div with variables': () => <html.div style={styles.variables} />,
  'html.div with calc() and variables': () => (
    <html.div style={styles.calcVariables} />
  ),
  'html.div with :hover style': () => <html.div style={styles.hover} />,
  'html.div with transition': () => <html.div style={styles.transition} />
};

// The update changes the style, and is the whole transition from when it starts to
// when it finishes. Nothing changes in the test of 'html.div with transition'.
export const platformUpdates = {
  'html.div running a transition': (i) => (
    <html.div
      style={[styles.running, i % 2 === 0 ? styles.before : styles.after]}
    />
  )
};

// The modules that are evaluated by each test. They use a new instance of the
// modules in 'dependencies', which isn't measured.
const library = require.resolveWeak('react-strict-dom');
export const loadTests = [
  { name: 'Load react-strict-dom', dependencies: [], modules: [library] },
  {
    // Uses 'css.defineVars', 'css.createTheme' and 'css.create'
    name: 'Create the screen styles',
    dependencies: [library],
    modules: [
      require.resolveWeak('./tokens.css'),
      require.resolveWeak('./styles')
    ]
  }
];

let nextRootTag = 1;

export function createRoot() {
  const rootTag = nextRootTag;
  // Root tags must end in 1
  nextRootTag += 10;
  return {
    render: (element) => {
      Fabric.render(element, rootTag, null, true);
    },
    unmount: () => {
      Fabric.stopSurface(rootTag);
    }
  };
}
