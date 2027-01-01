/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import * as ReactDOM from 'react-dom/client';
import { css, html } from 'react-strict-dom';

const styles = css.create({
  box: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    width: 100
  }
});

// The Babel plugin replaces JSX like <html.div> with <div>. Elements that are
// used in other ways are rendered by a component.
const Div = html.div;

// The elements that React Strict DOM is compared with. The names are the same on
// every platform, so that the results are in the same row.
export const baselineElements = {
  'Baseline: `View` / `div`': () => <div className="a b c d" />,
  'Baseline: `Text` / `span`': () => <span className="a b c">text</span>
};

export const platformElements = {
  'html.div (not compiled)': () => <Div style={styles.box} />
};

// The browser runs CSS transitions, so there is no update to measure
export const platformUpdates = {};

// Styles are created when the app is built, so there is little work to measure
export const loadTests = [];

export function createRoot() {
  return ReactDOM.createRoot(document.createElement('div'), {
    // By default, an error is lost and the test measures an empty root
    onUncaughtError: (error) => {
      throw error;
    }
  });
}
