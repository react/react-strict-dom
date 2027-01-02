/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { contexts, html } from 'react-strict-dom';
import { act, create } from 'react-test-renderer';

global.DOMRect = class DOMRect {
  constructor(x, y, width, height) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }
};

/**
 * Builds a fake host node mimicking the shape RN 0.82 exposes via element-node
 * refs. Properties present here pass through useStrictDOMElement; properties
 * intentionally omitted (setSelectionRange, selectionStart, selectionEnd,
 * complete) are the gaps strict-dom still polyfills.
 */
function buildHostNodeMock(overrides) {
  const ownerDocument = {
    nodeName: '#document',
    nodeType: 9
  };
  const node = {
    blur: () => {},
    focus: () => {},
    offsetWidth: 15,
    offsetHeight: 10,
    scrollTop: 0,
    setSelection: jest.fn(),
    ownerDocument,
    childNodes: [],
    children: [],
    parentNode: null,
    getRootNode() {
      return ownerDocument;
    },
    getBoundingClientRect() {
      return new DOMRect(1, 2, 15, 10);
    }
  };
  if (overrides != null) {
    Object.assign(node, overrides);
  }
  return node;
}

describe('<html.*> refs', () => {
  const { ViewportProvider } = contexts;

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

  describe('imperative api', () => {
    test('input ref polyfills selection range', () => {
      const setSelectionMock = jest.fn();
      function createNodeMock() {
        return buildHostNodeMock({ setSelection: setSelectionMock });
      }
      act(() => {
        create(
          <html.input
            ref={(node) => {
              expect(node.offsetWidth).toBe(15);
              expect(node.selectionStart).toBe(0);
              expect(node.selectionEnd).toBe(0);
              expect(() => node.setSelectionRange(1, 5)).not.toThrow();
              expect(setSelectionMock).toHaveBeenCalledWith(1, 5);
              expect(node.selectionStart).toBe(1);
              expect(node.selectionEnd).toBe(5);
            }}
          />,
          { createNodeMock }
        );
      });
    });

    test('input ref calls inherited host node methods on the host node', () => {
      // RN host instances define `focus` and `blur` on the prototype chain and
      // read internals off `this`, so the receiver has to stay the host node.
      const receivers = {};
      let hostNode;
      function createNodeMock() {
        const prototype = {
          blur() {
            receivers.blur = this;
          },
          focus() {
            receivers.focus = this;
          }
        };
        const ownProperties = buildHostNodeMock();
        delete ownProperties.blur;
        delete ownProperties.focus;
        hostNode = Object.assign(Object.create(prototype), ownProperties);
        return hostNode;
      }
      act(() => {
        create(
          <html.input
            ref={(node) => {
              node.focus();
              node.blur();
            }}
          />,
          { createNodeMock }
        );
      });
      expect(receivers.focus).toBe(hostNode);
      expect(receivers.blur).toBe(hostNode);
    });

    test('strict refs passed to host node methods are unwrapped', () => {
      const received = [];
      const prototype = {
        contains(otherNode) {
          return otherNode === this || otherNode?.parentNode === this;
        },
        measureLayout(...args) {
          received.push(...args);
        }
      };
      const hostNodes = {};
      function createNodeMock(element) {
        const id = element.props.nativeID;
        hostNodes[id] = Object.assign(
          Object.create(prototype),
          buildHostNodeMock()
        );
        return hostNodes[id];
      }
      const parentRef = React.createRef();
      const childRef = React.createRef();
      act(() => {
        create(
          <html.div id="parent" ref={parentRef}>
            <html.div id="child" ref={childRef} />
          </html.div>,
          { createNodeMock }
        );
      });
      const parent = parentRef.current;
      const child = childRef.current;
      hostNodes.child.parentNode = hostNodes.parent;

      expect(parent).not.toBe(hostNodes.parent);
      expect(parent.contains(parent)).toBe(true);
      expect(parent.contains(hostNodes.parent)).toBe(true);
      expect(parent.contains(child)).toBe(true);
      expect(child.contains(parent)).toBe(false);

      const onSuccess = () => {};
      const derived = Object.create(hostNodes.parent);
      const bare = Object.create(null);
      child.measureLayout(parent, onSuccess, undefined, null, derived, bare);
      expect(received).toHaveLength(6);
      expect(received[0]).toBe(hostNodes.parent);
      expect(received[1]).toBe(onSuccess);
      expect(received[2]).toBe(undefined);
      expect(received[3]).toBe(null);
      expect(received[4]).toBe(derived);
      expect(received[5]).toBe(bare);
    });

    test('inherited host node methods are looked up once per host node class', () => {
      class BaseNode {
        measure() {
          return ['base', this];
        }
        focus() {
          return ['base', this];
        }
      }
      class ViewNode extends BaseNode {
        focus() {
          return ['view', this];
        }
      }
      class InputNode extends BaseNode {
        clear() {
          return ['input', this];
        }
      }
      const getStrictRef = (hostNode) => {
        const ref = React.createRef();
        act(() => {
          create(<html.div ref={ref} />, { createNodeMock: () => hostNode });
        });
        return ref.current;
      };
      const getOwnPropertyNames = jest.spyOn(Object, 'getOwnPropertyNames');
      const countLookups = () =>
        getOwnPropertyNames.mock.calls.filter(
          ([object]) => object === BaseNode.prototype
        ).length;

      const viewNodes = [new ViewNode(), new ViewNode()];
      const inputNode = new InputNode();
      const viewRefs = viewNodes.map(getStrictRef);
      expect(countLookups()).toBe(1);
      const inputRef = getStrictRef(inputNode);
      expect(countLookups()).toBe(2);
      getOwnPropertyNames.mockRestore();

      viewRefs.forEach((viewRef, i) => {
        expect(viewRef.focus()[0]).toBe('view');
        expect(viewRef.focus()[1]).toBe(viewNodes[i]);
        expect(viewRef.measure()[1]).toBe(viewNodes[i]);
        expect(viewRef.clear).toBe(undefined);
      });
      // Refs of the same class share their methods
      expect(viewRefs[0].focus).toBe(viewRefs[1].focus);
      expect(inputRef.focus()[0]).toBe('base');
      expect(inputRef.focus()[1]).toBe(inputNode);
      expect(inputRef.clear()[1]).toBe(inputNode);
    });

    test('ref methods can be replaced', () => {
      const hostFocus = jest.fn();
      const hostNode = Object.assign(
        Object.create({ focus: hostFocus }),
        buildHostNodeMock()
      );
      delete hostNode.focus;
      const ref = React.createRef();
      act(() => {
        create(
          <ViewportProvider viewportWidth={1000}>
            <html.input ref={ref} />
          </ViewportProvider>,
          { createNodeMock: () => hostNode }
        );
      });
      const element = ref.current;

      ['focus', 'getBoundingClientRect', 'setSelectionRange'].forEach(
        (name) => {
          const original = element[name];
          const spy = jest.spyOn(element, name).mockReturnValue('mock');
          expect(element[name]()).toBe('mock');
          spy.mockRestore();
          expect(element[name]).toBe(original);
        }
      );
      expect(hostFocus).not.toHaveBeenCalled();
      element.focus();
      expect(hostFocus).toHaveBeenCalledTimes(1);
    });

    test('input ref does not throw when host node is null', () => {
      act(() => {
        create(
          <html.input
            ref={(node) => {
              expect(() => node.getBoundingClientRect()).toThrow();
            }}
          />,
          { createNodeMock: () => null }
        );
      });
    });
  });

  describe('attaching refs', () => {
    const options = { createNodeMock: () => buildHostNodeMock() };
    let root;

    const render = (element) => {
      act(() => {
        if (root == null) {
          root = create(element, options);
        } else {
          root.update(element);
        }
      });
    };

    afterEach(() => {
      root = null;
    });

    test('ref object', () => {
      const ref = React.createRef();
      render(<html.div ref={ref} />);
      expect(ref.current.nodeName).toBe('DIV');
      act(() => {
        root.unmount();
      });
      expect(ref.current).toBe(null);
    });

    test('ref callback', () => {
      const ref = jest.fn();
      render(<html.div ref={ref} />);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(ref.mock.lastCall[0].nodeName).toBe('DIV');
      // Not called again if it hasn't changed
      render(<html.div ref={ref} />);
      expect(ref).toHaveBeenCalledTimes(1);
      act(() => {
        root.unmount();
      });
      expect(ref).toHaveBeenCalledTimes(2);
      expect(ref.mock.lastCall[0]).toBe(null);
    });

    test('ref callback with cleanup', () => {
      const cleanup = jest.fn();
      const ref = jest.fn(() => cleanup);
      render(<html.input ref={ref} />);
      expect(ref).toHaveBeenCalledTimes(1);
      expect(cleanup).not.toHaveBeenCalled();
      act(() => {
        root.unmount();
      });
      expect(ref).toHaveBeenCalledTimes(1);
      expect(cleanup).toHaveBeenCalledTimes(1);
    });

    test('changing the ref', () => {
      const refA = React.createRef();
      const cleanupB = jest.fn();
      const refB = jest.fn(() => cleanupB);
      render(<html.span />);
      render(<html.span ref={refA} />);
      expect(refA.current.nodeName).toBe('SPAN');
      render(<html.span ref={refB} />);
      expect(refA.current).toBe(null);
      expect(refB).toHaveBeenCalledTimes(1);
      render(<html.span />);
      expect(refB).toHaveBeenCalledTimes(1);
      expect(cleanupB).toHaveBeenCalledTimes(1);
    });
  });

  describe('DOM node shape', () => {
    test('nodeName returns uppercase tag for html.div', () => {
      function createNodeMock() {
        return buildHostNodeMock({ tagName: 'RN:View' });
      }
      act(() => {
        create(
          <html.div
            ref={(node) => {
              expect(node.nodeName).toBe('DIV');
            }}
          />,
          { createNodeMock }
        );
      });
    });

    test('nodeName returns uppercase tag for html.span', () => {
      function createNodeMock() {
        return buildHostNodeMock({ tagName: 'RN:View' });
      }
      act(() => {
        create(
          <html.span
            ref={(node) => {
              expect(node.nodeName).toBe('SPAN');
            }}
          />,
          { createNodeMock }
        );
      });
    });

    test('getBoundingClientRect passes through when viewport scale is 1', () => {
      function createNodeMock() {
        return buildHostNodeMock();
      }
      act(() => {
        create(
          <html.div
            ref={(node) => {
              const rect = node.getBoundingClientRect();
              expect(rect.x).toBe(1);
              expect(rect.y).toBe(2);
              expect(rect.width).toBe(15);
              expect(rect.height).toBe(10);
            }}
          />,
          { createNodeMock }
        );
      });
    });

    test('getBoundingClientRect is scaled when viewport scale is not 1', () => {
      function createNodeMock() {
        return buildHostNodeMock();
      }
      const SCALE = 2;
      act(() => {
        create(
          <ViewportProvider viewportWidth={1000}>
            <html.div
              ref={(node) => {
                const rect = node.getBoundingClientRect();
                // useWindowDimensions mock returns width: 2000.
                // viewportScale = 2000 / 1000 = 2, so values are halved.
                expect(rect.x).toBe(1 / SCALE);
                expect(rect.y).toBe(2 / SCALE);
                expect(rect.width).toBe(15 / SCALE);
                expect(rect.height).toBe(10 / SCALE);
              }}
            />
          </ViewportProvider>,
          { createNodeMock }
        );
      });
    });

    test('ownerDocument, getRootNode, childNodes, children pass through', () => {
      let underlyingNode;
      function createNodeMock() {
        underlyingNode = buildHostNodeMock();
        return underlyingNode;
      }
      act(() => {
        create(
          <html.div
            ref={(node) => {
              expect(node.ownerDocument).toBe(underlyingNode.ownerDocument);
              expect(node.getRootNode()).toBe(underlyingNode.ownerDocument);
              expect(node.childNodes).toBe(underlyingNode.childNodes);
              expect(node.children).toBe(underlyingNode.children);
              expect(node.parentNode).toBe(null);
            }}
          />,
          { createNodeMock }
        );
      });
    });

    test('strict ref identity is stable for the same underlying node', () => {
      const captured = [];
      let underlyingNode;
      function createNodeMock() {
        // react-test-renderer reuses the same mock node across renders
        // when the element tree shape is unchanged, so this is one node
        // observed twice.
        underlyingNode = underlyingNode ?? buildHostNodeMock();
        return underlyingNode;
      }
      const refCallback = (node) => {
        if (node != null) {
          captured.push(node);
        }
      };
      let renderer;
      act(() => {
        renderer = create(<html.div key="a" ref={refCallback} />, {
          createNodeMock
        });
      });
      act(() => {
        renderer.update(<html.div key="b" ref={refCallback} />);
      });
      expect(captured.length).toBeGreaterThanOrEqual(2);
      expect(captured[0]).toBe(captured[captured.length - 1]);
    });

    test('html.img ref returns complete=false when underlying node omits it', () => {
      function createNodeMock() {
        return buildHostNodeMock();
        // `complete` deliberately omitted
      }
      act(() => {
        create(
          <html.img
            ref={(node) => {
              expect(node.complete).toBe(false);
            }}
            src="x"
          />,
          { createNodeMock }
        );
      });
    });

    test('html.img ref passes through complete when underlying node exposes it', () => {
      function createNodeMock() {
        return buildHostNodeMock({ complete: true });
      }
      act(() => {
        create(
          <html.img
            ref={(node) => {
              expect(node.complete).toBe(true);
            }}
            src="x"
          />,
          { createNodeMock }
        );
      });
    });
  });
});
