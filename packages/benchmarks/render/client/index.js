/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { Text, View } from 'react-native';
import Fabric from 'react-native/Libraries/Renderer/shims/ReactFabric';
import { Screen } from './Screen';

const styles = css.create({
  box: {
    backgroundColor: 'white',
    borderRadius: 8,
    padding: 16,
    width: 100
  },
  hover: {
    backgroundColor: { default: 'white', ':hover': 'gray' },
    padding: 16
  },
  relative: {
    padding: '1rem',
    width: '50vw'
  },
  text: {
    color: 'black',
    fontSize: 14,
    fontWeight: 'bold'
  },
  transition: {
    opacity: 1,
    transitionDuration: '200ms',
    transitionProperty: 'opacity'
  }
});

const nativeStyles = {
  box: { backgroundColor: 'white', borderRadius: 8, padding: 16, width: 100 },
  text: { color: 'black', fontSize: 14, fontWeight: 'bold' }
};

const handleClick = () => {};
const handleRef = () => {};

const elements = {
  'html.div': () => <html.div />,
  'html.div with style': () => <html.div style={styles.box} />,
  'html.div with relative units': () => <html.div style={styles.relative} />,
  'html.div with :hover style': () => <html.div style={styles.hover} />,
  'html.div with transition': () => <html.div style={styles.transition} />,
  'html.div with text': () => <html.div>text</html.div>,
  'html.div with ref': () => <html.div ref={handleRef} />,
  'html.span': () => <html.span style={styles.text}>text</html.span>,
  'html.button': () => <html.button onClick={handleClick} />,
  'html.img': () => <html.img src="https://example.com/image.png" />,
  'html.input': () => <html.input />,
  'View (React Native)': () => <View style={nativeStyles.box} />,
  'Text (React Native)': () => <Text style={nativeStyles.text}>text</Text>
};

const LIST_SIZE = 100;

const tests = [
  ...Object.keys(elements).map((name) => {
    const createElement = elements[name];
    return {
      name,
      // The number of times that the element is rendered
      size: LIST_SIZE,
      // Always creates new elements, so that updates don't bail out
      create: () => (
        <>
          {Array.from({ length: LIST_SIZE }, (_, i) => (
            <React.Fragment key={i}>{createElement()}</React.Fragment>
          ))}
        </>
      )
    };
  }),
  {
    name: 'screen',
    size: 1,
    create: (i) => <Screen selectedIndex={i} />
  }
];

globalThis.benchmarks = { Fabric, tests };
