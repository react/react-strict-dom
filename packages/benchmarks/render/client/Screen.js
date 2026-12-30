/**
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import * as React from 'react';
import { html } from 'react-strict-dom';
import { darkTheme, styles } from './styles';

/**
 * A screen with a typical mix of elements and styles: a themed header, filters,
 * and a list of cards with images, text, and buttons.
 */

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
