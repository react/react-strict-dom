/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { compat, contexts, css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

const tokens = css.defineVars({ color: 'red' });
const theme = css.createTheme(tokens, { color: 'blue' });
const styles = css.create({
  color: { color: 'red' },
  colorScheme: { colorScheme: 'dark' },
  display: { display: 'flex' },
  fontSize: { fontSize: '2em' },
  themed: { color: tokens.color }
});

function renderEach(elements) {
  let root;
  act(() => {
    root = create(null, { createNodeMock: () => ({}) });
  });
  elements.forEach((element) => {
    act(() => {
      root.update(element);
    });
  });
  return root;
}

describe('the children of an element', () => {
  const onMount = jest.fn();
  const onRender = jest.fn();

  function Child() {
    React.useEffect(() => {
      onMount();
    }, []);
    return <html.span>child</html.span>;
  }

  // Renders again if the context of its parent changes
  const MemoizedChild = React.memo(function MemoizedChild() {
    return (
      <compat.native>
        {() => {
          onRender();
          return null;
        }}
      </compat.native>
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe.each(['div', 'span'])('<%s>', (tagName) => {
    const Element = html[tagName];

    test.each([
      ['color', styles.color],
      ['colorScheme', styles.colorScheme],
      ['display', styles.display],
      ['fontSize', styles.fontSize],
      ['a theme', theme]
    ])('are not remounted if %s is added or removed', (_, style) => {
      renderEach([
        <html.div>
          <Element>
            <Child />
          </Element>
        </html.div>,
        <html.div>
          <Element style={style}>
            <Child />
          </Element>
        </html.div>,
        <html.div>
          <Element>
            <Child />
          </Element>
        </html.div>
      ]);
      expect(onMount).toHaveBeenCalledTimes(1);
    });
  });

  test('do not remount the element if they are added later', () => {
    const ref = jest.fn();
    renderEach([
      <html.div ref={ref} style={styles.color}>
        {null}
      </html.div>,
      <html.div ref={ref} style={styles.color}>
        <Child />
      </html.div>
    ]);
    // A ref is called again if the native element is remounted
    expect(ref).toHaveBeenCalledTimes(1);
  });

  test('are not remounted by <compat.native>', () => {
    const renderChild = () => <Child />;
    renderEach([
      <compat.native children={renderChild} />,
      <compat.native children={renderChild} style={styles.color} />
    ]);
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  test('are not remounted by <contexts.ThemeProvider>', () => {
    renderEach([
      <contexts.ThemeProvider>
        <Child />
      </contexts.ThemeProvider>,
      <contexts.ThemeProvider customProperties={{ '--color': 'red' }}>
        <Child />
      </contexts.ThemeProvider>
    ]);
    expect(onMount).toHaveBeenCalledTimes(1);
  });

  test.each([
    ['inherited styles', () => <html.div style={styles.color} />],
    ['a theme', () => <html.div style={theme} />],
    [
      '<contexts.ThemeProvider>',
      () => <contexts.ThemeProvider customProperties={{ '--color': 'red' }} />
    ]
  ])('do not render again if %s has the same values', (_, createElement) => {
    const createParent = () =>
      React.cloneElement(createElement(), { children: <MemoizedChild /> });
    renderEach([createParent()]);
    const initialCount = onRender.mock.calls.length;
    onRender.mockClear();
    renderEach([createParent(), createParent()]);
    expect(onRender).toHaveBeenCalledTimes(initialCount);
  });

  test('render again if a theme changes', () => {
    const otherTheme = css.createTheme(tokens, { color: 'green' });
    const Text = React.memo(() => <html.span style={styles.themed} />);
    const root = renderEach([
      <html.div style={theme}>
        <Text />
      </html.div>,
      <html.div style={otherTheme}>
        <Text />
      </html.div>
    ]);
    expect(root.toJSON().children[0].props.style.color).toBe('green');
  });
});
