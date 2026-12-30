/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { css, html } from 'react-strict-dom';

/**
 * A screen with a typical mix of elements and styles: a themed header, filters,
 * and a list of cards with images, text, and buttons.
 */

const tokens = css.defineVars({
  accent: 'blue',
  background: 'white',
  gap: '8px',
  text: 'black'
});

const darkTheme = css.createTheme(tokens, {
  background: 'black',
  text: 'white'
});

const styles = css.create({
  screen: {
    backgroundColor: tokens.background,
    color: tokens.text,
    padding: '1rem'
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
    margin: 0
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
    transitionDuration: '100ms',
    transitionProperty: 'opacity'
  }
});

const filters = ['All', 'Recent', 'Popular', 'Saved'];
const tags = ['One', 'Two', 'Three'];
const cards = Array.from({ length: 30 }, (_, i) => ({
  description: 'A description that is long enough to need more than one line',
  image: `https://example.com/${i}.png`,
  title: `Card ${i}`
}));

const handleClick = () => {};

function Filter({ isSelected, label }) {
  return (
    <html.button
      aria-pressed={isSelected}
      onClick={handleClick}
      style={[styles.filter, isSelected && styles.filterSelected]}
    >
      <html.span style={styles.filterText}>{label}</html.span>
    </html.button>
  );
}

function Card({ card, isSelected }) {
  return (
    <html.article style={[styles.card, isSelected && styles.cardSelected]}>
      <html.img
        alt={card.title}
        height={80}
        src={card.image}
        style={styles.image}
        width={80}
      />
      <html.div style={styles.content}>
        <html.h2 style={styles.title}>{card.title}</html.h2>
        <html.p style={styles.description}>{card.description}</html.p>
        <html.div style={styles.tags}>
          {tags.map((tag) => (
            <html.div key={tag} style={styles.tag}>
              {tag}
            </html.div>
          ))}
        </html.div>
      </html.div>
      <html.button onClick={handleClick} style={styles.action}>
        Open
      </html.button>
    </html.article>
  );
}

export function Screen({ selectedIndex }) {
  return (
    <html.main style={styles.screen}>
      <html.header style={[darkTheme, styles.header]}>
        <html.h1 style={styles.heading}>Cards</html.h1>
        <html.input placeholder="Search" />
      </html.header>
      <html.nav style={styles.filters}>
        {filters.map((label, i) => (
          <Filter
            isSelected={i === selectedIndex % filters.length}
            key={label}
            label={label}
          />
        ))}
      </html.nav>
      <html.section>
        {cards.map((card, i) => (
          <Card card={card} isSelected={i === selectedIndex} key={card.title} />
        ))}
      </html.section>
    </html.main>
  );
}
