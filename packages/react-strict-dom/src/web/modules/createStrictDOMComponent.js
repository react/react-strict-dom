/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { CompiledStyle } from 'styleq';
import type { StrictProps } from '../../types/StrictProps';

import * as React from 'react';
import { errorMsg } from '../../shared/logUtils';
import { isPropAllowed } from '../../shared/isPropAllowed';
import { merge } from '../css/merge';

// $FlowFixMe[unclear-type] precise typing would block the in-place `delete` of invalid keys.
function validateStrictProps(props: any) {
  Object.keys(props).forEach((key) => {
    const isValid = isPropAllowed(key);
    if (!isValid) {
      errorMsg(`invalid prop "${key}"`);
      delete props[key];
    }
  });
}

export function createStrictDOMComponent<T, P extends StrictProps>(
  TagName: string,
  defaultStyle: StrictProps['style']
): component(ref?: React.RefSetter<T>, ...P) {
  const debugStyle: CompiledStyle = {
    $$css: true,
    'debug::name': `html-${TagName}`
  };

  component Component(ref?: React.RefSetter<T>, ...props: P) {
    /**
     * get host props
     */
    const { for: htmlFor, style, ...restProps } = props;
    const hostProps: { ...P, htmlFor?: string } = restProps;
    validateStrictProps(hostProps);

    if (htmlFor != null) {
      hostProps.htmlFor = htmlFor;
    }
    if (props.role != null) {
      // $FlowFixMe[incompatible-type] "presentation" synonym has wider browser support
      hostProps.role = props.role === 'none' ? 'presentation' : props.role;
    }
    if (TagName === 'button') {
      hostProps.type = hostProps.type ? hostProps.type : 'button';
    } else if (TagName === 'input' || TagName === 'textarea') {
      hostProps.dir = hostProps.dir ? hostProps.dir : 'auto';
    }

    /**
     * get host style props
     */
    // $FlowFixMe[incompatible-type] styleq doesn't accept an undefined '$$css'
    const hostStyleProps = merge([debugStyle, defaultStyle, style]);

    /**
     * Construct tree
     *
     * Intentional flow errors as we are asking for a more specific type
     * than React itself, and the name of the host element can be any string.
     */
    const element = (
      // $FlowFixMe[incompatible-type]
      // $FlowFixMe[prop-missing]
      <TagName {...hostProps} {...hostStyleProps} ref={ref as $FlowFixMe} />
    );
    return element;
  }

  // eslint-disable-next-line no-unreachable
  Component.displayName = `html.${TagName}`;
  return Component;
}
