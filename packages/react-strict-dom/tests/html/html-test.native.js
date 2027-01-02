/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';
import { Linking, View } from 'react-native';

describe('<html.*> (native polyfills)', () => {
  beforeEach(() => {
    // avoid console messages for these tests
    jest.spyOn(console, 'error');
    console.error.mockImplementation(() => {});
    jest.spyOn(console, 'warn');
    console.warn.mockImplementation(() => {});
  });

  afterEach(() => {
    console.error.mockRestore();
    console.warn.mockRestore();
    jest.clearAllMocks();
  });

  test('opt in to strict layout conformance', () => {
    let root;
    act(() => {
      root = create(<html.div data-layoutconformance="strict" />);
    });
    expect(root.toJSON()).toMatchSnapshot('strict layout');
  });

  test('auto-wraps raw strings', () => {
    const styles = css.create({
      root: {
        color: 'black'
      }
    });

    let root;
    act(() => {
      root = create(<html.div style={styles.root}>text</html.div>);
    });
    expect(root.toJSON()).toMatchSnapshot('auto-wrap raw strings');
  });

  test.each(['div', 'button'])(
    'raw strings in <%s> have visible overflow',
    (tagName) => {
      const Element = html[tagName];
      const styles = css.create({
        root: {
          overflow: 'hidden'
        }
      });

      let root;
      act(() => {
        root = create(<Element style={styles.root}>text</Element>);
      });
      const element = root.toJSON();
      expect(element.props.style.overflow).toBe('hidden');
      expect(element.children[0].props.style.overflow).toBe('visible');
    }
  );

  test('auto-wraps interpolated text siblings', () => {
    const count = 3;

    let root;
    act(() => {
      root = create(<html.div>Count: {count}</html.div>);
    });
    expect(root.toJSON()).toMatchObject({
      type: 'ViewNativeComponent',
      children: [{ type: 'NativeText', children: ['Count: 3'] }]
    });
  });

  test('auto-wraps numeric only child', () => {
    const count = 3;

    let root;
    act(() => {
      root = create(<html.div>{count}</html.div>);
    });
    expect(root.toJSON()).toMatchObject({
      type: 'ViewNativeComponent',
      children: [{ type: 'NativeText', children: ['3'] }]
    });
  });

  test('auto-wraps bigint only child', () => {
    const count = 3n;

    let root;
    act(() => {
      root = create(<html.div>{count}</html.div>);
    });
    expect(root.toJSON()).toMatchObject({
      type: 'ViewNativeComponent',
      children: [{ type: 'NativeText', children: ['3'] }]
    });
  });

  test('auto-wraps interpolated bigint siblings', () => {
    const count = 3n;

    let root;
    act(() => {
      root = create(<html.div>Count: {count}</html.div>);
    });
    expect(root.toJSON()).toMatchObject({
      type: 'ViewNativeComponent',
      children: [{ type: 'NativeText', children: ['Count: 3'] }]
    });
  });

  test('ignores empty interpolated children', () => {
    const count = 3;

    let root;
    act(() => {
      root = create(
        <html.div>
          {count}
          {null}
          {false}
          {' items'}
        </html.div>
      );
    });
    expect(root.toJSON()).toMatchObject({
      type: 'ViewNativeComponent',
      children: [{ type: 'NativeText', children: ['3 items'] }]
    });
  });

  test('does not wrap mixed text and element children', () => {
    const count = 3;

    let root;
    act(() => {
      root = create(
        <html.div>
          Count: {count}
          <html.span>nested</html.span>
        </html.div>
      );
    });
    const children = root.toJSON().children;
    expect(children).toHaveLength(3);
    expect(children[0]).toBe('Count: ');
    expect(children[1]).toBe('3');
    expect(children[2]).toMatchObject({
      type: 'NativeText',
      children: ['nested']
    });
  });

  describe('polyfills: layout', () => {
    test('default block layout', () => {
      let root;
      act(() => {
        root = create(<html.div />);
      });
      expect(root.toJSON()).toMatchSnapshot('block layout');
    });

    test('default flex layout', () => {
      const styles = css.create({
        root: {
          display: 'flex'
        }
      });

      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.div />
            <html.div />
          </html.div>
        );
      });
      expect(root.toJSON()).toMatchSnapshot('flex layout');
    });

    test('block layout override of flex layout', () => {
      const styles = css.create({
        root: {
          flexDirection: 'row',
          alignItems: 'start',
          flexShrink: '1',
          display: 'block'
        }
      });

      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.div />
          </html.div>
        );
      });
      expect(root.toJSON()).toMatchSnapshot('block layout override of flex');
    });

    [
      'alignContent',
      'alignItems',
      'columnGap',
      'flexDirection',
      'flexWrap',
      'gap',
      'justifyContent',
      'rowGap'
    ].forEach((styleProp) => {
      test(`block layout error: "${styleProp}"`, () => {
        const styles = css.create({
          root: {
            [styleProp]: 'center'
          }
        });
        act(() => {
          create(<html.div style={styles.root} />);
        });
        expect(console.error).toHaveBeenCalledWith(
          expect.stringContaining(
            `"display:flex" is required for "${styleProp}" to have an effect.`
          )
        );
      });
    });

    ['flex', 'flexBasis', 'flexGrow', 'flexShrink'].forEach((styleProp) => {
      test(`block layout error for flex child: "${styleProp}"`, () => {
        const styles = css.create({
          root: {
            [styleProp]: 1
          }
        });
        act(() => {
          create(
            <html.div>
              <html.div style={styles.root} />
            </html.div>
          );
        });
        expect(console.error).toHaveBeenCalledWith(
          expect.stringContaining(
            `"display:flex" is required on the parent for "${styleProp}" to have an effect.`
          )
        );
      });

      test(`no error for child of React Native element: "${styleProp}"`, () => {
        const styles = css.create({
          root: {
            [styleProp]: 1
          }
        });
        let root;
        act(() => {
          root = create(
            <View>
              <html.div style={styles.root} />
            </View>
          );
        });
        expect(root.toJSON().children[0].props.style[styleProp]).toBe(1);
        expect(console.error).not.toHaveBeenCalledWith(
          expect.stringContaining('"display:flex" is required on the parent')
        );
      });
    });
  });

  describe('polyfills: props', () => {
    describe('global', () => {
      test('"aria-description" prop', () => {
        let root;
        act(() => {
          root = create(<html.button aria-description="Opens a dialog" />);
        });
        expect(root.toJSON().props.accessibilityHint).toBe('Opens a dialog');
      });

      test('"aria-current" prop', () => {
        const getState = (props) => {
          let root;
          act(() => {
            root = create(<html.a {...props} />);
          });
          return root.toJSON().props.accessibilityState;
        };
        // reported as "selected"
        expect(getState({ 'aria-current': 'page' }).selected).toBe(true);
        expect(getState({ 'aria-current': true }).selected).toBe(true);
        expect(getState({ 'aria-current': false }).selected).toBe(false);
        expect(getState({})).toBeUndefined();
        // 'aria-selected' takes precedence
        expect(
          getState({ 'aria-current': 'page', 'aria-selected': false }).selected
        ).toBe(false);
      });

      test('"aria-pressed" prop', () => {
        const getProps = (element) => {
          let root;
          act(() => {
            root = create(element);
          });
          return root.toJSON().props;
        };
        // a button is a toggle button, and reports "pressed" as "checked"
        [true, false, 'mixed'].forEach((pressed) => {
          const props = getProps(<html.button aria-pressed={pressed} />);
          expect(props.accessibilityRole).toBe('togglebutton');
          expect(props.role).toBeUndefined();
          expect(props.accessibilityState.checked).toBe(pressed);
        });
        // explicit button role (view and text)
        [html.div, html.span].forEach((Element) => {
          const props = getProps(<Element aria-pressed={true} role="button" />);
          expect(props.accessibilityRole).toBe('togglebutton');
          expect(props.role).toBeUndefined();
          expect(props.accessibilityState.checked).toBe(true);
        });
        // not a toggle button without 'aria-pressed'
        const button = getProps(<html.button />);
        expect(button.accessibilityRole).toBeUndefined();
        expect(button.role).toBe('button');
        expect(button.accessibilityState).toBeUndefined();
        // other roles are preserved
        const other = getProps(<html.button aria-pressed={true} role="tab" />);
        expect(other.accessibilityRole).toBeUndefined();
        expect(other.role).toBe('tab');
        expect(other.accessibilityState.checked).toBe(true);
        // 'aria-checked' takes precedence
        expect(
          getProps(<html.div aria-checked={false} aria-pressed={true} />)
            .accessibilityState.checked
        ).toBe(false);
      });

      test('"dir" prop', () => {
        ['auto', 'ltr', 'rtl'].forEach((dir) => {
          let block, text;
          act(() => {
            block = create(<html.div dir={dir} />);
          });
          act(() => {
            text = create(<html.p dir={dir} />);
          });
          expect(block.toJSON()).toMatchSnapshot(`"${dir}" block`);
          expect(text.toJSON()).toMatchSnapshot(`"${dir}" text`);
        });
      });

      test('"hidden" prop', () => {
        let root;
        act(() => {
          root = create(<html.div hidden />);
        });

        expect(root.toJSON()).toMatchSnapshot();

        let rootOther;
        act(() => {
          rootOther = create(<html.div hidden style={{ display: 'flex' }} />);
        });
        expect(rootOther.toJSON()).toMatchSnapshot('display set');

        [true, false, 'true', 'false', 'hidden', 'until-found'].forEach(
          (hidden) => {
            let root;
            act(() => {
              root = create(<html.input hidden={hidden} />);
            });
            expect(root.toJSON()).toMatchSnapshot(`"${hidden}"`);
          }
        );
      });

      test('"inputMode" prop', () => {
        ['decimal', 'email', 'numeric', 'search', 'tel', 'url'].forEach(
          (inputMode) => {
            let root;
            act(() => {
              root = create(<html.input inputMode={inputMode} />);
            });
            expect(root.toJSON()).toMatchSnapshot(`"${inputMode}"`);
          }
        );
      });

      test('"onClick" prop', () => {
        const onClick = jest.fn();
        let root;
        act(() => {
          root = create(<html.div onClick={onClick} />);
        });
        act(() => {
          root.root.children[0].props.onPress({
            nativeEvent: {
              altKey: true,
              button: 0,
              ctrlKey: true,
              metaKey: true,
              shiftKey: true
            }
          });
        });
        expect(onClick).toHaveBeenCalledWith(
          expect.objectContaining({
            altKey: true,
            button: 0,
            ctrlKey: true,
            metaKey: true,
            shiftKey: true,
            type: 'click'
          })
        );
      });

      test('"onClick" prop uses the same native handler if it has not changed', () => {
        const onClick = jest.fn();
        const nextOnClick = jest.fn();
        let root;
        const render = (element) => {
          act(() => {
            root = root ?? create(null);
            root.update(element);
          });
          return root.root.children[0].props.onPress;
        };
        const onPress = render(<html.button onClick={onClick} />);
        expect(render(<html.button onClick={onClick} />)).toBe(onPress);

        render(<html.button onClick={nextOnClick} />)({ nativeEvent: {} });
        expect(onClick).not.toHaveBeenCalled();
        expect(nextOnClick).toHaveBeenCalledTimes(1);
      });

      test('"onKeyDown" prop', () => {
        const onKeyDown = jest.fn();
        let root;
        act(() => {
          root = create(<html.input onKeyDown={onKeyDown} />);
        });
        act(() => {
          root.root.children[0].props.onKeyPress({ nativeEvent: { key: 'a' } });
        });
        expect(onKeyDown).toHaveBeenCalledWith(
          expect.objectContaining({
            key: 'a',
            type: 'keydown'
          })
        );
        act(() => {
          root.root.children[0].props.onSubmitEditing();
        });
        expect(onKeyDown).toHaveBeenCalledWith(
          expect.objectContaining({
            key: 'Enter',
            type: 'keydown'
          })
        );
      });

      test('"enterKeyHint" prop', () => {
        const getProps = (element) => {
          let root;
          act(() => {
            root = create(element);
          });
          return root.root.children[0].props;
        };
        const onKeyDown = () => {};
        // "next" with a keydown handler keeps focus on submit
        const next = getProps(
          <html.input enterKeyHint="next" onKeyDown={onKeyDown} />
        );
        expect(next.enterKeyHint).toBe('next');
        expect(next.submitBehavior).toBe('submit');
        // otherwise the React Native default is preserved
        expect(
          getProps(<html.input enterKeyHint="next" />).submitBehavior
        ).toBeUndefined();
        expect(
          getProps(<html.input enterKeyHint="done" onKeyDown={onKeyDown} />)
            .submitBehavior
        ).toBeUndefined();
        expect(
          getProps(<html.textarea enterKeyHint="next" onKeyDown={onKeyDown} />)
            .submitBehavior
        ).toBeUndefined();
      });

      test('"role" prop', () => {
        const getAccessible = (element) => {
          let root;
          act(() => {
            root = create(element);
          });
          return root.toJSON().props.accessible;
        };
        // roles that are a single unit are accessibility elements
        expect(getAccessible(<html.div role="heading" />)).toBe(true);
        expect(getAccessible(<html.div role="img" />)).toBe(true);
        expect(getAccessible(<html.div role="switch" />)).toBe(true);
        // roles that can contain interactive elements must only contain text
        expect(getAccessible(<html.div role="heading">text</html.div>)).toBe(
          true
        );
        expect(
          getAccessible(
            <html.div role="heading">
              <html.button>text</html.button>
            </html.div>
          )
        ).toBeUndefined();
        // container roles keep their descendants reachable on iOS
        expect(getAccessible(<html.div />)).toBeUndefined();
        expect(getAccessible(<html.div role="list" />)).toBeUndefined();
        expect(getAccessible(<html.div role="none" />)).toBeUndefined();
        expect(getAccessible(<html.ul />)).toBeUndefined();
        expect(getAccessible(<html.li />)).toBeUndefined();
      });

      test('"tabIndex" prop', () => {
        let root;
        act(() => {
          root = create(<html.input tabIndex={-1} />);
        });
        expect(root.toJSON()).toMatchSnapshot();
      });
    });

    describe('<a>', () => {
      const press = async (element) => {
        let root;
        act(() => {
          root = create(element);
        });
        // Ignore the deprecation warning from "create"
        console.error.mockClear();
        await act(async () => {
          root.root.children[0].props.onPress({ nativeEvent: {} });
        });
      };

      test.each(['https://example.com', 'mailto:a@example.com', 'my-app://a'])(
        '"href" prop opens "%s"',
        async (href) => {
          await press(<html.a href={href}>link</html.a>);
          expect(Linking.openURL).toHaveBeenCalledTimes(1);
          expect(Linking.openURL).toHaveBeenCalledWith(href);
          expect(console.error).not.toHaveBeenCalled();
        }
      );

      test.each(['', '/path', 'path?a=b:c', '#id', '//example.com'])(
        '"href" prop does not open relative URL "%s"',
        async (href) => {
          await press(<html.a href={href}>link</html.a>);
          expect(Linking.openURL).not.toHaveBeenCalled();
          expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('relative URLs are not supported')
          );
        }
      );

      test('"href" prop logs an error if the URL fails to open', async () => {
        Linking.openURL.mockReturnValueOnce(
          Promise.reject(new Error('No app found'))
        );
        await press(<html.a href="unknown:a">link</html.a>);
        expect(console.error).toHaveBeenCalledWith(
          expect.stringContaining('failed to open "unknown:a". No app found')
        );
      });

      test('"onClick" is called before the link opens', async () => {
        const onClick = jest.fn((event) => {
          expect(event.defaultPrevented).toBe(false);
          expect(Linking.openURL).not.toHaveBeenCalled();
        });
        await press(<html.a href="https://example.com" onClick={onClick} />);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(Linking.openURL).toHaveBeenCalledTimes(1);
      });

      test('"onClick" can prevent the link from opening', async () => {
        const onClick = jest.fn((event) => {
          event.preventDefault();
          expect(event.defaultPrevented).toBe(true);
        });
        await press(<html.a href="/path" onClick={onClick} />);
        expect(onClick).toHaveBeenCalledTimes(1);
        expect(Linking.openURL).not.toHaveBeenCalled();
        expect(console.error).not.toHaveBeenCalled();
      });
    });

    describe('<img>', () => {
      test('"src" prop with loading props', () => {
        let root;
        act(() => {
          root = create(
            <html.img
              crossOrigin="use-credentials"
              decoding="async"
              fetchPriority="auto"
              loading="lazy"
              referrerPolicy="no-referrer"
              src="https://src.jpg"
            />
          );
        });
        expect(root.toJSON()).toMatchSnapshot();
      });

      test('"srcSet" prop with loading props', () => {
        let root;
        act(() => {
          root = create(
            <html.img
              crossOrigin="use-credentials"
              decoding="async"
              fetchPriority="auto"
              loading="lazy"
              referrerPolicy="no-referrer"
              srcSet="https://src.jpg 1x, https://srcx2.jpg 2x"
            />
          );
        });
        expect(root.toJSON()).toMatchSnapshot();
      });

      test('disables Android fadeDuration default', () => {
        let root;
        act(() => {
          root = create(<html.img src="https://src.jpg" />);
        });
        expect(root.toJSON().props.fadeDuration).toBe(0);
      });

      test('"onError" and "onLoad" prop', () => {
        const onError = jest.fn();
        const onLoad = jest.fn();

        let root;
        act(() => {
          root = create(
            <html.img onError={onError} onLoad={onLoad} src="https://src.jpg" />
          );
        });
        const element = root.toJSON();

        element.props.onError();
        expect(onError).toHaveBeenCalledWith({ type: 'error' });

        // Expected event shape
        element.props.onLoad({
          nativeEvent: {
            source: {
              height: 100,
              width: 200
            }
          }
        });
        expect(onLoad).toHaveBeenCalledWith({
          target: {
            naturalHeight: 100,
            naturalWidth: 200
          },
          type: 'load'
        });

        // Fabric event bug
        element.props.onLoad({
          nativeEvent: {
            source: undefined
          }
        });
        expect(onLoad).toHaveBeenCalledWith({
          target: {
            naturalHeight: undefined,
            naturalWidth: undefined
          },
          type: 'load'
        });
      });
    });

    describe('<input>', () => {
      test('"autoComplete" prop', () => {
        [
          'additional-name',
          'address-line1',
          'address-line2',
          'bday',
          'bday-day',
          'bday-month',
          'bday-year',
          'cc-csc',
          'cc-exp',
          'cc-exp-month',
          'cc-exp-year',
          'cc-number',
          'country',
          'current-password',
          'email',
          'family-name',
          'given-name',
          'honorific-prefix',
          'honorific-suffix',
          'name',
          'new-password',
          'nickname',
          'off',
          'on',
          'one-time-code',
          'organization',
          'organization-title',
          'postal-code',
          'sex',
          'street-address',
          'tel',
          'tel-country-code',
          'tel-national',
          'url',
          'username'
        ].forEach((autoComplete) => {
          let root;
          act(() => {
            root = create(<html.input autoComplete={autoComplete} />);
          });
          expect(root.toJSON()).toMatchSnapshot(`"${autoComplete}"`);
        });
      });

      test('"autoCapitalize" prop', () => {
        ['none', 'sentences', 'words', 'characters'].forEach(
          (autoCapitalize) => {
            let root;
            act(() => {
              root = create(<html.input autoCapitalize={autoCapitalize} />);
            });
            expect(root.toJSON()).toMatchSnapshot(`"${autoCapitalize}"`);
          }
        );
      });

      test('"disabled" prop', () => {
        let root;
        act(() => {
          root = create(<html.input disabled={true} />);
        });
        expect(root.toJSON()).toMatchSnapshot();
      });

      test('"onChange" and "onInput" prop', () => {
        const onChange = jest.fn();
        const onInput = jest.fn();
        let root;
        act(() => {
          root = create(<html.input onChange={onChange} onInput={onInput} />);
        });
        const element = root.toJSON();
        element.props.onChange({
          nativeEvent: {
            text: 'hello world'
          }
        });
        // onChange and onInput are aliases in React DOM (not spec compliant)
        expect(onChange).toHaveBeenCalledWith(
          expect.objectContaining({
            target: expect.objectContaining({
              value: 'hello world'
            }),
            type: 'change'
          })
        );
        expect(onInput).toHaveBeenCalledWith(
          expect.objectContaining({
            target: expect.objectContaining({
              value: 'hello world'
            }),
            type: 'input'
          })
        );
      });

      test('"type" prop', () => {
        ['email', 'number', 'password', 'search', 'tel', 'url'].forEach(
          (type) => {
            let root;
            act(() => {
              root = create(<html.input type={type} />);
            });
            expect(root.toJSON()).toMatchSnapshot(`"${type}"`);
          }
        );

        ['checkbox', 'date', 'radio'].forEach((type, i) => {
          act(() => {
            create(<html.input type={type} />);
          });
          expect(console.error).toHaveBeenCalledWith(
            expect.stringContaining('React Strict DOM')
          );
        });
      });

      test('"style" prop', () => {
        const styles = css.create({
          input: {
            color: 'red',
            fontWeight: 'bold',
            '::placeholder': {
              color: 'pink'
            }
          }
        });
        let root;
        act(() => {
          root = create(<html.input style={styles.input} />);
        });
        expect(root.toJSON()).toMatchSnapshot();
      });
    });

    describe('<textarea>', () => {
      test('"disabled" prop', () => {
        let root;
        act(() => {
          root = create(<html.textarea disabled={true} />);
        });
        expect(root.toJSON()).toMatchSnapshot();
      });

      test('"rows" prop', () => {
        let root;
        act(() => {
          root = create(<html.textarea rows={5} />);
        });
        expect(root.toJSON()).toMatchSnapshot();
      });
    });

    describe('<button>', () => {
      test('"disabled" prop', () => {
        let root;
        act(() => {
          root = create(<html.button disabled={true} />);
        });
        expect(root.toJSON().props.disabled).toBe(true);
        expect(root.toJSON().props.focusable).toBe(false);
        act(() => {
          root.update(<html.button disabled={false} />);
        });
        expect(root.toJSON().props.disabled).not.toBe(true);
        expect(root.toJSON().props.focusable).not.toBe(false);
      });
    });
  });

  describe('polyfills: inheritence', () => {
    test('inherited styles', () => {
      const styles = css.create({
        inherits: {
          borderColor: 'red', // e.g., should not inherit
          color: 'red',
          cursor: 'pointer',
          fontFamily: 'Arial',
          fontSize: '2em',
          fontStyle: 'italic',
          fontVariant: 'variant',
          fontWeight: 'bold',
          letterSpacing: '10px',
          lineHeight: 2,
          textAlign: 'right',
          textDecorationColor: 'red',
          textDecorationLine: 'underline',
          textDecorationStyle: 'solid',
          textIndent: '10px',
          textTransform: 'uppercase',
          whiteSpace: 'pre'
        },
        alsoInherits: {
          fontWeight: 300,
          fontSize: '2em'
        },
        text: {
          fontSize: '1.5em'
        }
      });
      // This also tests that unitless line-height is correctly inherited, including
      // through nested text elements.
      let root;
      act(() => {
        root = create(
          <html.div style={styles.inherits}>
            <html.div style={styles.alsoInherits}>
              <html.span style={styles.text}>Inherits text styles</html.span>
              <html.input placeholder="Does not inherit text styles" />
            </html.div>
          </html.div>
        );
      });
      expect(root.toJSON()).toMatchSnapshot();
    });

    test('inherited fontSize', () => {
      const tokens = css.defineVars({
        rootFontSize: '2em',
        rootFontSizeHover: '3em',
        nestedFontSize: '1.5em'
      });

      const styles = css.create({
        root: {
          fontSize: {
            default: tokens.rootFontSize,
            ':hover': tokens.rootFontSizeHover
          }
        },
        nested: {
          fontSize: tokens.nestedFontSize
        }
      });
      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.span>text</html.span>
            <html.span style={styles.nested}>text</html.span>
          </html.div>
        );
      });
      const getFontSize = (element) => element.props.style.fontSize;
      let rootElement = root.toJSON();
      let firstChild = rootElement.children[0];
      let secondSecond = rootElement.children[1];
      expect(getFontSize(firstChild)).toBe(2 * 16);
      // check that 'em' values are correctly inherited
      expect(getFontSize(secondSecond)).toBe(1.5 * 2 * 16);
      // check hover interaction updates inherited value
      act(() => {
        rootElement.props.onMouseEnter();
      });
      rootElement = root.toJSON();
      firstChild = rootElement.children[0];
      secondSecond = rootElement.children[1];
      expect(getFontSize(firstChild)).toBe(3 * 16);
      expect(getFontSize(secondSecond)).toBe(1.5 * 3 * 16);
    });

    test('inherited color from a transitioned parent', () => {
      const styles = css.create({
        button: {
          transitionProperty: 'backgroundColor, color',
          transitionDuration: '300ms',
          color: {
            default: 'white',
            ':active': 'green'
          }
        },
        inherit: {
          color: 'inherit'
        }
      });

      let root;
      act(() => {
        root = create(
          <html.button style={styles.button}>
            <html.span style={styles.inherit}>span</html.span>
            <html.div>
              <html.span>nested span</html.span>
            </html.div>
            <html.div>string</html.div>
            <html.input style={styles.inherit} />
          </html.button>
        );
      });

      const getTextElements = () => {
        const [span, div, stringDiv, input] = root.toJSON().children;
        return [span, div.children[0], stringDiv.children[0], input];
      };
      const expectInheritedColor = (color) => {
        const elements = getTextElements();
        // The type must not change, or elements remount during the press
        expect(elements.map((element) => element.type)).toEqual([
          'Animated.Text',
          'Animated.Text',
          'Animated.Text',
          'Animated.TextInput'
        ]);
        elements.forEach((element) => {
          expect(element.props.style.color).toEqual(color);
        });
      };

      expectInheritedColor('white');

      act(() => {
        root.toJSON().props.onPointerDown();
      });
      expectInheritedColor({
        inputRange: [0, 1],
        outputRange: ['white', 'green']
      });

      act(() => {
        root.toJSON().props.onPointerUp();
      });
      expectInheritedColor({
        inputRange: [0, 1],
        outputRange: ['green', 'white']
      });
    });

    test('inherited styles from a parent transitioning other properties', () => {
      const styles = css.create({
        root: {
          color: 'red',
          transitionProperty: 'opacity',
          transitionDuration: '300ms'
        }
      });

      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.span>text</html.span>
          </html.div>
        );
      });
      expect(root.toJSON().children[0].type).toBe('NativeText');
    });

    test('inherited lineHeight (unitless)', () => {
      const styles = css.create({
        root: {
          lineHeight: 2
        },
        text: {
          fontSize: '2em'
        },
        nestedText: {
          lineHeight: '0.5'
        }
      });
      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.span style={styles.text}>
              <html.span style={styles.nestedText}>hello</html.span>
            </html.span>
          </html.div>
        );
      });
      const getLineHeight = (element) => element.props.style.lineHeight;
      const rootElement = root.toJSON();
      const firstChild = rootElement.children[0];
      const firstGrandChild = firstChild.children[0];
      expect(getLineHeight(firstChild)).toBe(64);
      expect(getLineHeight(firstGrandChild)).toBe(16);
    });

    test('inherited lineHeight (em)', () => {
      const styles = css.create({
        root: {
          lineHeight: '2em'
        },
        text: {
          fontSize: '2em'
        },
        nestedText: {
          lineHeight: 2
        }
      });
      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.span style={styles.text}>
              <html.span style={styles.nestedText}>hello</html.span>
            </html.span>
          </html.div>
        );
      });
      const getLineHeight = (element) => element.props.style.lineHeight;
      const rootElement = root.toJSON();
      const firstChild = rootElement.children[0];
      const firstGrandChild = firstChild.children[0];

      expect(getLineHeight(firstChild)).toBe(32);
      expect(getLineHeight(firstGrandChild)).toBe(64);
    });

    test('inherited styles for auto-fix of raw strings', () => {
      const tokens = css.defineVars({
        color: 'red',
        fontSize: '1em',
        lineHeight: 1
      });
      const theme = css.createTheme(tokens, {
        color: 'green',
        fontSize: '2em',
        lineHeight: 3
      });

      const styles = css.create({
        root: {
          color: tokens.color,
          fontSize: tokens.fontSize,
          lineHeight: tokens.lineHeight
        },
        text: {
          fontSize: tokens.fontSize
        }
      });

      let root;
      act(() => {
        root = create(
          <html.div style={[theme, styles.root]}>
            <html.div style={styles.text}>text</html.div>
          </html.div>
        );
      });
      expect(root.toJSON()).toMatchSnapshot();
    });

    test('fontSize to resolve em units', () => {
      const styles = css.create({
        root: {
          fontSize: '2em',
          maxHeight: '2em'
        }
      });
      let root;
      act(() => {
        root = create(<html.div style={styles.root} />);
      });
      const rootElement = root.toJSON();
      expect(rootElement.props.style.fontSize).toBeUndefined();
      expect(rootElement.props.style.maxHeight).toBe(2 * 2 * 16);
    });

    test('"inherit" and "unset" keyword', () => {
      const styles = css.create({
        root: {
          backgroundColor: 'red',
          color: 'green',
          cursor: 'crosshair',
          direction: 'rtl',
          fontFamily: 'Foo',
          fontSize: '2em',
          fontStyle: 'oblique',
          fontVariant: 'small-caps',
          fontWeight: '300',
          letterSpacing: '2px',
          lineHeight: '30px',
          textAlign: 'center',
          textDecorationColor: 'red',
          textDecorationLine: 'dashed',
          textDecorationStyle: 'solid',
          textIndent: '10px',
          textTransform: 'uppercase',
          whiteSpace: 'pre'
        },
        inherit: {
          backgroundColor: 'inherit',
          color: {
            default: 'inherit',
            ':hover': 'red'
          },
          cursor: 'inherit',
          direction: 'inherit',
          fontFamily: 'inherit',
          fontSize: 'inherit',
          fontStyle: 'inherit',
          fontVariant: 'inherit',
          fontWeight: 'inherit',
          letterSpacing: 'inherit',
          lineHeight: 'inherit',
          textAlign: 'inherit',
          textDecorationColor: 'inherit',
          textDecorationLine: 'inherit',
          textDecorationStyle: 'inherit',
          textIndent: 'inherit',
          textTransform: 'inherit',
          whiteSpace: 'inherit'
        },
        unset: {
          backgroundColor: 'unset',
          color: 'unset',
          cursor: 'unset',
          direction: 'unset',
          fontFamily: 'unset',
          fontSize: 'unset',
          fontStyle: 'unset',
          fontVariant: 'unset',
          fontWeight: 'unset',
          letterSpacing: 'unset',
          lineHeight: 'unset',
          textAlign: 'unset',
          textDecorationColor: 'unset',
          textDecorationLine: 'unset',
          textDecorationStyle: 'unset',
          textIndent: 'unset',
          textTransform: 'unset',
          whiteSpace: 'unset'
        }
      });
      let root;
      act(() => {
        root = create(
          <html.div style={styles.root}>
            <html.span style={styles.inherit}>text</html.span>
            <html.h1 style={styles.inherit}>text</html.h1>
            <html.a style={styles.inherit}>text</html.a>
            <html.span style={styles.unset}>text</html.span>
            <html.h1 style={styles.unset}>text</html.h1>
            <html.a style={styles.unset}>text</html.a>
          </html.div>
        );
      });
      const getStyle = (element) => element.props.style;
      const rootElement = root.toJSON();

      // "inherit"
      let span = rootElement.children[0];
      let h1 = rootElement.children[1];
      let a = rootElement.children[2];
      expect(getStyle(span).backgroundColor).toBeUndefined();
      expect(getStyle(span).color).toBe('green');
      expect(getStyle(span).cursor).toBe('crosshair');
      expect(getStyle(span).direction).toBe('inherit');
      expect(getStyle(span).fontFamily).toBe('Foo');
      expect(getStyle(span).fontSize).toBe(32);
      expect(getStyle(span).fontStyle).toBe('oblique');
      expect(getStyle(span).fontVariant).toBe('small-caps');
      expect(getStyle(span).fontWeight).toBe('300');
      expect(getStyle(span).letterSpacing).toBe(2);
      expect(getStyle(span).lineHeight).toBe(30);
      expect(getStyle(span).textAlign).toBe('center');
      expect(getStyle(span).textDecorationColor).toBe('red');
      expect(getStyle(span).textDecorationLine).toBe('dashed');
      expect(getStyle(span).textDecorationStyle).toBe('solid');
      //expect(getStyle(span).textIndent).toBe('10px');
      expect(getStyle(span).textTransform).toBe('uppercase');
      //expect(getStyle(span).whiteSpace).toBe('pre');
      // h1 has default fontSize and fontWeight
      expect(getStyle(h1).fontSize).toBe(32);
      expect(getStyle(h1).fontWeight).toBe('300');
      // a has default color and textDecorationLine
      expect(getStyle(a).color).toBe('green');
      expect(getStyle(a).textDecorationLine).toBe('dashed');
      // check that pseudo-states still work
      act(() => {
        span.props.onPointerEnter();
      });
      expect(getStyle(root.toJSON().children[0]).color).toBe('red');

      // "unset" (behaves like "inherit" for inherited properties)
      span = rootElement.children[3];
      h1 = rootElement.children[4];
      a = rootElement.children[5];
      expect(getStyle(span).backgroundColor).toBeUndefined();
      expect(getStyle(span).color).toBe('green');
      expect(getStyle(span).cursor).toBe('crosshair');
      expect(getStyle(span).direction).toBe('inherit');
      expect(getStyle(span).fontFamily).toBe('Foo');
      expect(getStyle(span).fontSize).toBe(32);
      expect(getStyle(span).fontStyle).toBe('oblique');
      expect(getStyle(span).fontVariant).toBe('small-caps');
      expect(getStyle(span).fontWeight).toBe('300');
      expect(getStyle(span).letterSpacing).toBe(2);
      expect(getStyle(span).lineHeight).toBe(30);
      expect(getStyle(span).textAlign).toBe('center');
      expect(getStyle(span).textDecorationColor).toBe('red');
      expect(getStyle(span).textDecorationLine).toBe('dashed');
      expect(getStyle(span).textDecorationStyle).toBe('solid');
      //expect(getStyle(span).textIndent).toBe('10px');
      expect(getStyle(span).textTransform).toBe('uppercase');
      //expect(getStyle(span).whiteSpace).toBe('pre');
      // h1 has default fontSize and fontWeight
      expect(getStyle(h1).fontSize).toBe(32);
      expect(getStyle(h1).fontWeight).toBe('300');
      // a has default color and textDecorationLine
      expect(getStyle(a).color).toBe('green');
      expect(getStyle(a).textDecorationLine).toBe('dashed');
    });

    test.skip('"initial" keyword', () => {});
  });
});
