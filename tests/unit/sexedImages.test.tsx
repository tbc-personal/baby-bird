import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { hasSexedImages, imageFor, sexTagFor } from '../../src/lib/images';
import { ComparisonCard } from '../../src/components/ComparisonCard';
import { weekRow } from '../../src/data/comparisons';
import type { ComparisonImage, WeekRow } from '../../src/lib/schema';
import { AppStateProvider } from '../../src/state';
import { SettingsPanel } from '../../src/components/SettingsPanel';
import * as images from '../../src/lib/images';

function row(week: number): WeekRow {
  const found = weekRow(week);
  if (!found) throw new Error(`no row for week ${week}`);
  return found;
}

function variant(file: string, altText: string): ComparisonImage {
  return {
    provider: 'commons',
    file,
    altText,
    credit: null,
    objectPosition: null,
    author: 'Test Author',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:x.jpg',
  };
}

/** Week 36 (Wood Duck) with a synthetic pair, so the tests run before any photo is curated. */
function pairedRow(): WeekRow {
  return {
    ...row(36),
    sexedImages: {
      male: variant('images/birds/wood-duck-male.jpg', 'A male wood duck.'),
      female: variant('images/birds/wood-duck-female.jpg', 'A female wood duck.'),
    },
  };
}

describe('imageFor', () => {
  it('shows the default photo when the sex is unknown', () => {
    expect(imageFor(pairedRow(), 'unknown')).toBe(pairedRow().image);
  });

  it('shows the matching variant when the row has a pair', () => {
    expect(imageFor(pairedRow(), 'male')?.file).toBe('images/birds/wood-duck-male.jpg');
    expect(imageFor(pairedRow(), 'female')?.file).toBe('images/birds/wood-duck-female.jpg');
  });

  it('falls back to the default photo on a row with no pair', () => {
    const plain = row(23);
    expect(imageFor(plain, 'male')).toBe(plain.image);
    expect(imageFor(plain, 'female')).toBe(plain.image);
  });

  it('tags only a sexed variant', () => {
    expect(sexTagFor(pairedRow(), 'male')).toBe('Male');
    expect(sexTagFor(pairedRow(), 'female')).toBe('Female');
    expect(sexTagFor(pairedRow(), 'unknown')).toBeNull();
    expect(sexTagFor(row(23), 'male')).toBeNull();
  });

  it('no seed or egg row carries a pair in the shipped data', () => {
    // A guard that is trivially true until photos are curated, and that the
    // validator also enforces; kept here so the card test above cannot pass on
    // data the validator would reject.
    const rows = [3, 7, 10, 13].map(row);
    expect(rows.every((r) => r.sexedImages === undefined)).toBe(true);
  });
});

describe('ComparisonCard with a sexed pair', () => {
  it('shows the female photo and a Female tag', () => {
    render(
      <ComparisonCard
        row={pairedRow()}
        units="imperial"
        reviewMode={false}
        base="/"
        babySex="female"
      />,
    );
    expect(screen.getByRole('img', { name: 'A female wood duck.' })).toBeInTheDocument();
    expect(screen.getByText('Female')).toBeInTheDocument();
  });

  it('is unchanged when no sex is chosen', () => {
    render(
      <ComparisonCard row={pairedRow()} units="imperial" reviewMode={false} base="/" />,
    );
    expect(screen.queryByText('Male')).toBeNull();
    expect(screen.queryByText('Female')).toBeNull();
    expect(screen.queryByRole('img', { name: /wood duck\.$/ })).toBeNull();
  });
});

describe('the baby-sex setting', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('is hidden while no week carries a pair', () => {
    vi.spyOn(images, 'hasSexedImages').mockReturnValue(false);
    render(
      <AppStateProvider>
        <SettingsPanel />
      </AppStateProvider>,
    );
    expect(screen.queryByRole('group', { name: 'If you know' })).toBeNull();
  });

  it('defaults to Not saying and can be changed', async () => {
    vi.spyOn(images, 'hasSexedImages').mockReturnValue(true);
    const user = userEvent.setup();
    render(
      <AppStateProvider>
        <SettingsPanel />
      </AppStateProvider>,
    );
    const notSaying = screen.getByRole('button', { name: 'Not saying' });
    expect(notSaying).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Girl' }));
    expect(screen.getByRole('button', { name: 'Girl' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('matches the shipped data', () => {
    expect(hasSexedImages()).toBe(
      [14, 20, 21, 25, 32, 36, 39, 40].some((w) => row(w).sexedImages !== undefined),
    );
  });
});
