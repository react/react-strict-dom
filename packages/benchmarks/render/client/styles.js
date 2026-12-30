/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { css } from 'react-strict-dom';
import { tokens } from './tokens.css';

export const darkTheme = css.createTheme(tokens, {
  background: 'black',
  text: 'white'
});

export const styles = css.create({
  screen: {
    backgroundColor: tokens.background,
    color: tokens.text,
    padding: { default: '1rem', '@media (min-width: 800px)': '2rem' }
  },
  header: {
    alignItems: 'center',
    backgroundColor: tokens.background,
    display: 'flex',
    justifyContent: 'space-between',
    paddingBlock: 12,
    paddingInline: 16
  },
  heading: {
    color: tokens.text,
    fontSize: '1.5rem',
    fontWeight: 'bold',
    margin: 0,
    textShadow: '0 1px 2px gray'
  },
  filters: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.gap,
    paddingBlock: tokens.gap
  },
  filter: {
    backgroundColor: { default: 'lightgray', ':hover': 'gray' },
    borderRadius: 16,
    borderWidth: 0,
    paddingBlock: 4,
    paddingInline: 12
  },
  filterText: {
    color: 'black',
    fontSize: 14
  },
  filterSelected: {
    backgroundColor: tokens.accent
  },
  card: {
    borderColor: 'lightgray',
    borderRadius: 8,
    borderStyle: 'solid',
    borderWidth: 1,
    display: 'flex',
    gap: tokens.gap,
    marginBlockEnd: 12,
    padding: 12
  },
  cardSelected: {
    borderColor: tokens.accent
  },
  image: {
    borderRadius: 4,
    objectFit: 'cover'
  },
  content: {
    flexGrow: 1,
    flexShrink: 1
  },
  title: {
    fontSize: '1rem',
    fontWeight: 'bold',
    lineHeight: 1.25
  },
  description: {
    color: 'gray',
    fontSize: 14,
    lineClamp: 2
  },
  tags: {
    display: 'flex',
    gap: 4
  },
  tag: {
    backgroundColor: 'lightgray',
    borderRadius: 4,
    paddingInline: 4
  },
  action: {
    opacity: { default: 1, ':active': 0.5 },
    transform: 'translateY(1px) scale(1.1)',
    transitionDuration: '100ms',
    transitionProperty: 'opacity'
  }
});
