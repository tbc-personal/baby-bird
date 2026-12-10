/**
 * Which photograph a card shows (docs/plans/sexed-bird-photos.md).
 *
 * The default `image` is what everyone sees unless they have chosen a sex and
 * the row carries a male/female pair. Only bird rows can carry one (the
 * validator enforces it), so the "from week 14" rule falls out of the data and
 * needs no week check here.
 */
import { COMPARISON_WEEKS } from '../data/comparisons';
import type { ComparisonImage, WeekRow } from './schema';
import type { BabySex } from './storage';

export function imageFor(row: WeekRow, sex: BabySex): ComparisonImage | null {
  if (sex !== 'unknown' && row.sexedImages) return row.sexedImages[sex];
  return row.image;
}

/** The corner tag for a sexed photo, or null when the default photo is showing. */
export function sexTagFor(row: WeekRow, sex: BabySex): string | null {
  if (sex === 'unknown' || !row.sexedImages) return null;
  return sex === 'male' ? 'Male' : 'Female';
}

/**
 * True once at least one week carries a pair. The setting is hidden until then,
 * so the code can ship before any photograph is curated.
 */
export function hasSexedImages(rows: readonly WeekRow[] = COMPARISON_WEEKS): boolean {
  return rows.some((row) => row.sexedImages !== undefined);
}
