/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';

/**
 * The area that contains the animated elements of a demo.
 */
export function DemoStage({ children }) {
  return <html.div style={styles.stage}>{children}</html.div>;
}

/**
 * The button that starts the animation of a demo.
 */
export function DemoButton({ children, color, disabled, onClick }) {
  return (
    <html.button
      disabled={disabled}
      onClick={onClick}
      style={[styles.button, styles.buttonColor(color)]}
    >
      {children}
    </html.button>
  );
}

const styles = css.create({
  stage: {
    alignItems: 'center',
    display: 'flex',
    height: 100,
    justifyContent: 'center'
  },
  button: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 10,
    borderStyle: 'solid',
    borderWidth: 1,
    cursor: { default: 'pointer', ':disabled': 'default' },
    fontSize: 14,
    fontWeight: '600',
    paddingBlock: 10,
    paddingInline: 20
  },
  buttonColor: (color) => ({
    borderColor: color,
    color
  })
});
