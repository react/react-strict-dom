/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

'use strict';

/**
 * The parts of the DOM that React DOM uses to render. Nothing is stored in the
 * elements or laid out, so only the cost of the JavaScript is measured.
 */

const noop = () => {};

class Node {
  addEventListener() {}
  appendChild() {}
  insertBefore() {}
  removeChild() {}
}

class Text extends Node {
  nodeType = 3;
}

class CSSStyleDeclaration {
  // React DOM uses this for custom properties
  setProperty() {}
}

class Element extends Node {
  nodeType = 1;
  namespaceURI = 'http://www.w3.org/1999/xhtml';

  constructor(nodeName, ownerDocument) {
    super();
    this.nodeName = nodeName.toUpperCase();
    this.ownerDocument = ownerDocument;
    this.style = new CSSStyleDeclaration();
  }

  // The Web Animations API. A finished animation has no effect on the element.
  animate() {
    return { cancel: noop };
  }
  removeAttribute() {}
  setAttribute() {}

  // React DOM replaces these accessors on inputs to track their values
  get checked() {
    return false;
  }
  set checked(value) {}
  get value() {
    return '';
  }
  set value(value) {}
}

class Document extends Node {
  activeElement = null;
  nodeName = '#document';
  nodeType = 9;

  createElement(nodeName) {
    return new Element(nodeName, this);
  }
  createTextNode() {
    return new Text();
  }
}

function createGlobals() {
  const document = new Document();
  return {
    addEventListener: noop,
    document,
    HTMLIFrameElement: class {},
    navigator: { userAgent: '' },
    removeEventListener: noop
  };
}

module.exports = { createGlobals };
