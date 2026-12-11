import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TodayScreen } from '../../src/screens/Today';
import { ComparisonCard } from '../../src/components/ComparisonCard';
import { AppStateProvider } from '../../src/state';
import { STORAGE_KEY } from '../../src/lib/storage';
import { hrefFor } from '../../src/lib/router';
import {
  FIRST_COMPARISON_WEEK,
  LAST_COMPARISON_WEEK,
  parseIsoDate,
} from '../../src/lib/gestation';
import { COMPARISON_WEEKS, weekRow } from '../../src/data/comparisons';

function day(iso: string): Date {
  const parsed = parseIsoDate(iso);
  if (!parsed) throw new Error(`bad fixture date: ${iso}`);
  return parsed;
}

function saveLmp(inputDate: string) {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, method: 'lmp', inputDate }),
  );
}

function renderToday(today: string, week: number | null = null) {
  return render(
    <AppStateProvider>
      <TodayScreen today={day(today)} week={week} />
    </AppStateProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('Today screen (mockup 2)', () => {
  it('shows the header, the big line, and the card', () => {
    saveLmp('2026-03-29');
    renderToday('2026-09-06');

    expect(screen.getByText('Second trimester')).toBeInTheDocument();
    expect(screen.getByText('due Jan 3')).toBeInTheDocument();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('23 weeks, 0 days');
    expect(heading).toHaveTextContent('119 days to go');

    // "Week 23" is not repeated on the card itself — the heading above already
    // carries the week number, so the card leads straight with the comparison.
    expect(screen.getByText('Your baby is roughly the size of an')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Atlantic Puffin');
    expect(screen.getByText('Fratercula arctica')).toBeInTheDocument();
    expect(screen.getByText('11.4 in')).toBeInTheDocument();
    expect(screen.getByText('length, head to heel')).toBeInTheDocument();
    expect(screen.getByText('1 lb 1.6 oz')).toBeInTheDocument();
    expect(screen.getByText('weight (17.6 oz)')).toBeInTheDocument();
  });

  it('no longer carries the share button, which now lives on Setup', () => {
    saveLmp('2026-03-29');
    renderToday('2026-09-06');
    expect(
      screen.queryByRole('button', { name: 'Copy a shareable link' }),
    ).not.toBeInTheDocument();
  });

  it('shows the too-early state before week 3', () => {
    saveLmp('2026-09-01');
    renderToday('2026-09-06');
    expect(screen.getByText('Too early for a comparison')).toBeInTheDocument();
    expect(
      screen.getByText(/the first two weeks are before conception/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Your baby is roughly the size of/)).toBeNull();
  });

  it('renders week 3, the first comparison week', () => {
    saveLmp('2026-08-16'); // 21 days before 2026-09-06 → 3w0d
    renderToday('2026-09-06');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Poppy seed');
    // Nothing is proposed any more: grain of grit was dropped rather than
    // signed off, and the poppy seed moved down from week 2 to take its place.
    expect(screen.queryByText(/proposal, not yet signed off/)).toBeNull();
  });

  it('clamps past 42 weeks to the Osprey row', () => {
    saveLmp('2026-03-29');
    renderToday('2027-01-24');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('42+ weeks');
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Osprey');
    expect(screen.getByText(/Past 42 weeks/)).toBeInTheDocument();
  });

  it('shows the invalid state for a date that has not arrived', () => {
    saveLmp('2026-09-20');
    renderToday('2026-09-06');
    expect(screen.getByText('That date has not arrived yet')).toBeInTheDocument();
  });

  describe('the trimester pill follows the week on screen', () => {
    // Today is week 25 (second trimester) throughout: an LMP of 2026-03-29 puts
    // 2026-09-20 at 25w0d. Browsing away must move the pill with the card.
    const LMP = '2026-03-29';
    const TODAY = '2026-09-20';

    it('reads the current trimester when not browsing', () => {
      saveLmp(LMP);
      renderToday(TODAY);
      expect(screen.getByText('Second trimester')).toBeInTheDocument();
    });

    it.each([
      [3, 'First trimester'],
      [13, 'First trimester'],
      [14, 'Second trimester'],
      [27, 'Second trimester'],
      [28, 'Third trimester'],
      [42, 'Third trimester'],
    ])('reads week %i as %s while browsing', (week, label) => {
      saveLmp(LMP);
      renderToday(TODAY, week);
      expect(screen.getByText(label)).toBeInTheDocument();
    });

    it.each([
      [3, '7.5%'],
      [20, '50.0%'],
      [40, '100.0%'],
      [42, '100.0%'],
    ])('sets the bar to week %i of the 40-week term (%s)', (week, width) => {
      saveLmp(LMP);
      const { container } = renderToday(TODAY, week);
      expect(container.querySelector('.bar i')).toHaveStyle({ width });
    });

    it('leaves the due date alone, since it does not depend on the viewed week', () => {
      saveLmp(LMP);
      const { unmount } = renderToday(TODAY);
      const due = screen.getByText(/^due /).textContent;
      unmount();
      renderToday(TODAY, 3);
      expect(screen.getByText(/^due /).textContent).toBe(due);
    });
  });

  describe('tapping the due-date pill', () => {
    it('is hidden until the pill is tapped, then offers Setup and links there', async () => {
      const user = userEvent.setup();
      saveLmp('2026-03-29');
      renderToday('2026-09-06');

      const pill = screen.getByRole('button', { name: 'due Jan 3' });
      expect(pill).toHaveAttribute('aria-expanded', 'false');
      // jsdom does not apply stylesheets, so this can only check the attribute.
      const panel = document.getElementById(pill.getAttribute('aria-controls') ?? '');
      expect(panel).toHaveAttribute('hidden');

      await user.click(pill);

      expect(pill).toHaveAttribute('aria-expanded', 'true');
      expect(panel).not.toHaveAttribute('hidden');
      expect(screen.getByText('Change your due date?')).toBeVisible();
      const link = screen.getByRole('link', { name: 'Yes, go to Setup' });
      expect(link).toHaveAttribute('href', hrefFor({ name: 'setup' }));
    });

    it('closes again on a second tap of the pill', async () => {
      const user = userEvent.setup();
      saveLmp('2026-03-29');
      renderToday('2026-09-06');

      const pill = screen.getByRole('button', { name: 'due Jan 3' });
      await user.click(pill);
      expect(pill).toHaveAttribute('aria-expanded', 'true');

      await user.click(pill);
      expect(pill).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('names the real first week in the out-of-range empty state, not a hard-coded 2', () => {
    saveLmp('2026-03-29');
    renderToday('2026-09-06', 99);
    expect(screen.getByText('No comparison for week 99')).toBeInTheDocument();
    expect(
      screen.getByText(
        `The table runs from week ${FIRST_COMPARISON_WEEK} to week ${LAST_COMPARISON_WEEK}.`,
      ),
    ).toBeInTheDocument();
  });
});

describe('ComparisonCard', () => {
  function card(
    week: number,
    units: 'imperial' | 'metric' = 'imperial',
    reviewMode = false,
  ) {
    const row = weekRow(week);
    if (!row) throw new Error(`no row for week ${week}`);
    return render(
      <ComparisonCard row={row} units={units} reviewMode={reviewMode} base="/" />,
    );
  }

  it('derives the article and keeps the egg suffix from the row', () => {
    card(10);
    expect(screen.getByText('Your baby is roughly the size of an')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'American Robin egg',
    );
  });

  it('uses "a" where the name starts with a consonant', () => {
    card(22);
    expect(screen.getByText('Your baby is roughly the size of a')).toBeInTheDocument();
  });

  it('converts to metric, rounding cm to one decimal and grams to whole', () => {
    card(23, 'metric');
    expect(screen.getByText('28.9 cm')).toBeInTheDocument();
    expect(screen.getByText('499 g')).toBeInTheDocument();
  });

  it('notes the measurement convention on weeks 20 and 21 only', () => {
    // Matched loosely on purpose. What this test is about is which weeks carry
    // the note, not how it is worded, and it broke once on an edit that only
    // hyphenated "crown to rump".
    const note = /crown.?to.?rump.+week 20/i;

    const twenty = card(20);
    expect(screen.getByText(note)).toBeInTheDocument();
    twenty.unmount();

    const twentyOne = card(21);
    expect(screen.getByText(note)).toBeInTheDocument();
    twentyOne.unmount();

    card(19);
    expect(screen.queryByText(note)).toBeNull();
  });

  it('shows the crown-to-rump label before the switch', () => {
    card(20);
    expect(screen.getByText('length, crown to rump')).toBeInTheDocument();
  });

  it('links out to All About Birds for bird and egg rows', () => {
    card(23);
    expect(screen.getByRole('link', { name: /More at All About Birds/ })).toHaveAttribute(
      'href',
      'https://www.allaboutbirds.org/guide/Atlantic_Puffin/overview',
    );
  });

  it('falls back to Wikipedia for seed rows, which have no All About Birds page', () => {
    card(3);
    expect(screen.getByRole('link', { name: /More on Wikipedia/ })).toHaveAttribute(
      'href',
      'https://en.wikipedia.org/wiki/Poppy_seed',
    );
  });

  it('shows the "Photo coming" silhouette when no asset is curated', () => {
    // Ask the data which week that is rather than naming one. This test used to
    // say week 23, and broke the day the Atlantic Puffin got a photograph — the
    // same way the PWA specs broke when the real calendar moved past week 23.
    const uncurated = COMPARISON_WEEKS.find((row) => !row.image?.file);
    if (!uncurated) throw new Error('every week has a photo; this test is obsolete');
    card(uncurated.week);
    expect(screen.getByText('Photo coming')).toBeInTheDocument();
  });

  it('says the seed weights are an upper bound', () => {
    card(3);
    expect(screen.getByText('weight, under 0.04 oz')).toBeInTheDocument();
  });
});

describe('looking ahead and back', () => {
  /** Week 23 on 2026-09-06, so there is room to step in both directions. */
  const AT_WEEK_23 = '2026-09-06';

  it('keeps days-to-go on the present week and shows no date range', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23);
    expect(screen.getByText(/119 days to go/)).toBeInTheDocument();
    expect(screen.queryByText(/back to this week/)).toBeNull();
  });

  it('points the arrows at the neighbouring weeks', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23);
    expect(screen.getByRole('link', { name: 'Previous week' })).toHaveAttribute(
      'href',
      '#/week/22',
    );
    expect(screen.getByRole('link', { name: 'Next week' })).toHaveAttribute(
      'href',
      '#/week/24',
    );
  });

  it('shows a future week, its offset, and its calendar dates', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23, 24);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Week 24');
    expect(screen.getByText(/1 week ahead/)).toBeInTheDocument();
    expect(screen.getByText(/September 13–19/)).toBeInTheDocument();
    expect(screen.queryByText(/days to go/)).toBeNull();
  });

  it('shows a past week', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23, 21);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Week 21');
    expect(screen.getByText(/2 weeks ago/)).toBeInTheDocument();
  });

  it("shows the browsed week's card, not the current one", () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23, 24);
    expect(screen.queryByText('Atlantic Puffin')).toBeNull();
    expect(screen.getByText(weekRow(24)?.comparison ?? '')).toBeInTheDocument();
  });

  it('offers a way back to the present week', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23, 24);
    expect(screen.getByRole('link', { name: 'back to this week' })).toHaveAttribute(
      'href',
      '#/',
    );
  });

  it('stops at the ends of the range without moving the heading', () => {
    saveLmp('2026-03-29');
    renderToday(AT_WEEK_23, 42);

    // Rendered as a span, so it is not a link and not focusable, but the
    // accessible name and the space it occupies both survive.
    expect(screen.queryByRole('link', { name: 'Next week' })).toBeNull();
    expect(screen.getByLabelText('Next week')).toHaveAttribute('aria-disabled', 'true');
    expect(screen.getByRole('link', { name: 'Previous week' })).toHaveAttribute(
      'href',
      '#/week/41',
    );
  });

  it('hides the labor panel while browsing, since it is about now', () => {
    saveLmp('2026-03-29');
    const present = renderToday('2026-12-01');
    expect(screen.getByText(/chance labor starts/i)).toBeInTheDocument();
    present.unmount();

    renderToday('2026-12-01', 30);
    expect(screen.queryByText(/chance labor starts/i)).toBeNull();
  });
});
