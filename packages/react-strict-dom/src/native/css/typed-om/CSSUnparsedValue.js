/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 *
 * @flow strict
 */

import type { CSSValueASTNode } from '../../../types/value-parser';

import valueParser from 'postcss-value-parser';
import { CSSLightDarkValue } from './CSSLightDarkValue';
import { CSSVariableReferenceValue } from './CSSVariableReferenceValue';
import { errorMsg, warnMsg } from '../../../shared/logUtils';

type CSSUnparsedSegment =
  | string
  | CSSLightDarkValue
  | CSSVariableReferenceValue;

// Arbitrary recursive depth limit in order to exit/throw early
const MAX_RESOLVE_DEPTH = 50;

function splitComponentValueListByComma(
  input: CSSValueASTNode[]
): CSSValueASTNode[][] {
  const output = [];
  let current = [];
  for (const value of input) {
    if (value.type === 'div' && value.value === ',') {
      output.push(current);
      current = [];
    } else {
      current.push(value);
    }
  }
  if (current.length > 0) {
    output.push(current);
  }
  return output;
}

const memoizedValues = new Map<string, CSSUnparsedValue>();

// https://drafts.css-houdini.org/css-typed-om-1/#cssunparsedvalue
export class CSSUnparsedValue /*extends CSSStyleValue*/ {
  static _resolveVariableName(input: CSSValueASTNode[]): string | null {
    const cleanedInput = input.filter((i) => i.type === 'word');
    if (cleanedInput.length !== 1) {
      return null;
    }
    return valueParser.stringify(cleanedInput[0]);
  }

  static _resolveUnparsedValue(
    input: CSSValueASTNode[],
    depth: number = 0
  ): CSSUnparsedValue {
    if (depth > MAX_RESOLVE_DEPTH) {
      if (__DEV__) {
        errorMsg(
          `reached maximum recursion limit (${MAX_RESOLVE_DEPTH}) while resolving custom properties — please ensure you don't have a custom property reference cycle.`
        );
      }
      return new CSSUnparsedValue([]);
    }

    const tokens: CSSUnparsedSegment[] = [];

    const appendString = (str: string) => {
      if (tokens.length > 0) {
        const lastToken = tokens.at(-1);
        if (typeof lastToken === 'string') {
          tokens[tokens.length - 1] = lastToken + str;
          return;
        }
      }
      tokens.push(str);
    };

    for (const currentValue of input) {
      if (currentValue.type === 'function') {
        if (currentValue.value === 'var') {
          const args = splitComponentValueListByComma(currentValue.nodes);
          const variableName = CSSUnparsedValue._resolveVariableName(args[0]);
          if (variableName == null) {
            if (__DEV__) {
              warnMsg(
                `Failed to resolve variable name from '${valueParser.stringify(
                  args[0]
                )}'`
              );
            }
            return new CSSUnparsedValue([]);
          }

          const fallbackValue =
            args[1] != null
              ? CSSUnparsedValue._resolveUnparsedValue(args[1], depth + 1)
              : undefined;

          try {
            tokens.push(
              new CSSVariableReferenceValue(variableName, fallbackValue)
            );
          } catch (err) {
            if (__DEV__) {
              warnMsg(
                `Error creating CSSVariableReferenceValue: ${err.toString()}`
              );
            }
            return new CSSUnparsedValue([]);
          }
        } else if (currentValue.value === 'light-dark') {
          const args = splitComponentValueListByComma(currentValue.nodes);
          if (args.length !== 2 || args[0].length === 0) {
            if (__DEV__) {
              warnMsg(
                `invalid value "${valueParser.stringify(
                  currentValue
                )}". light-dark() requires a light value and a dark value.`
              );
            }
            return new CSSUnparsedValue([]);
          }
          tokens.push(
            new CSSLightDarkValue(
              CSSUnparsedValue._resolveUnparsedValue(args[0], depth + 1),
              CSSUnparsedValue._resolveUnparsedValue(args[1], depth + 1)
            )
          );
        } else {
          // stringify the function manually but still attempt to resolve the args
          appendString(`${currentValue.value}(`);
          const functionArgs = CSSUnparsedValue._resolveUnparsedValue(
            currentValue.nodes,
            depth + 1
          );
          for (const arg of functionArgs.values()) {
            if (typeof arg === 'string') {
              appendString(arg);
            } else {
              tokens.push(arg);
            }
          }
          appendString(')');
        }
      } else {
        appendString(valueParser.stringify(currentValue));
      }
    }
    return new CSSUnparsedValue(tokens);
  }

  // TODO: in the full spec this should take into account the property name
  // to determine what the value should be parsed to but as we currently are only taking
  // unparsed & variable references we can ignore it for now
  static parse(_property: string, input: string): CSSUnparsedValue {
    const memoizedValue = memoizedValues.get(input);
    if (memoizedValue != null) {
      return memoizedValue;
    }
    const componentValueList = valueParser(input).nodes;
    const parsedValue =
      CSSUnparsedValue._resolveUnparsedValue(componentValueList);
    memoizedValues.set(input, parsedValue);
    return parsedValue;
  }

  _tokens: CSSUnparsedSegment[];

  constructor(members: CSSUnparsedSegment[]) {
    // No super() call because it's slow in Hermes
    this._tokens = members;
  }

  get(index: number): CSSUnparsedSegment {
    return this._tokens[index];
  }

  get size(): number {
    return this._tokens.length;
  }

  values(): IterableIterator<CSSUnparsedSegment> {
    return this._tokens.values();
  }

  toString(): string {
    return this._tokens
      .map((t) => t.toString())
      .join('')
      .trim();
  }
}
