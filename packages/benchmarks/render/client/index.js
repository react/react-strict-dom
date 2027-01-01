/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { animatedElements, animations } from './animatedElements';
import {
  baselineElements,
  createRoot,
  loadTests,
  platformElements,
  platformUpdates
} from './platform';
import { Screen } from './Screen';
import { darkTheme } from './styles';

const styles = css.create({
  box: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    width: 100
  },
  text: {
    color: 'black',
    fontSize: 14,
    fontWeight: 'bold'
  }
});

const MemoizedElement = React.memo(() => <html.div style={styles.box} />);

const handleClick = () => {};
const handleRef = () => {};

const elements = {
  'html.div': () => <html.div />,
  'html.div with style': () => <html.div style={styles.box} />,
  'html.div with text': () => <html.div>text</html.div>,
  'html.div with ref': () => <html.div ref={handleRef} />,
  ...platformElements,
  'html.span': () => <html.span style={styles.text}>text</html.span>,
  'html.button': () => <html.button onClick={handleClick} />,
  'html.img': () => <html.img src="https://example.com/image.png" />,
  'html.input': () => <html.input />
};

// The children are the same in each update, and don't need to change
const updates = {
  'html.div toggling an inherited style': (i) => (
    <html.div style={i % 2 === 0 ? null : styles.text}>
      <html.div style={styles.box} />
    </html.div>
  ),
  'html.div with theme and memoized child': () => (
    <html.div style={darkTheme}>
      <MemoizedElement />
    </html.div>
  )
};

const LIST_SIZE = 100;

const createListTest = ([name, createElement]) => ({
  name,
  // The number of times that the element is rendered
  size: LIST_SIZE,
  // Always creates new elements, so that updates don't bail out
  create: (i) => (
    <>
      {Array.from({ length: LIST_SIZE }, (_, key) => (
        <React.Fragment key={key}>{createElement(i)}</React.Fragment>
      ))}
    </>
  )
});

// These only measure updates. Other tests measure how the same elements mount.
const createUpdateTest = (entry) => ({
  ...createListTest(entry),
  isUpdateOnly: true
});

// The results are reported in this order. Each suite runs in its own process.
const elementTests = [
  ...Object.entries(baselineElements).map(createListTest),
  {
    name: 'screen',
    size: 1,
    create: (i) => <Screen selectedIndex={i} />
  },
  ...Object.entries(elements).map(createListTest),
  ...Object.entries(updates).map(createUpdateTest),
  ...Object.entries(platformUpdates).map(createUpdateTest)
];

const animatedTests = [
  ...Object.entries(animatedElements).map(createListTest),
  ...Object.entries(animations).map(createUpdateTest)
];

globalThis.benchmarks = {
  createRoot,
  suites: {
    elements: { loadTests, renderTests: elementTests },
    animated: { loadTests: [], renderTests: animatedTests }
  }
};
