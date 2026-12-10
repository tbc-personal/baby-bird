import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SetupScreen } from '../../src/screens/Setup';
import { AppStateProvider } from '../../src/state';
import { parseSavedState, STORAGE_KEY } from '../../src/lib/storage';
import { SKIN_LIST } from '../../src/skins';
import { FIT_RESIDUALS } from '../../src/lib/laborProbability';

function save() {
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: 1, method: 'lmp', inputDate: '2026-03-29' }),
  );
}

/**
 * About is no longer a screen: it is the lower half of Setup. These cases still
 * live in their own file because what they cover — settings, credits, "Forget
 * my data" — is a distinct concern from the date form above it.
 */
function renderAbout() {
  return render(
    <AppStateProvider>
      <SetupScreen today={new Date(2026, 8, 6)} shared={null} />
    </AppStateProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('About, as the lower half of Setup', () => {
  it('offers every skin', () => {
    save();
    renderAbout();
    for (const skin of SKIN_LIST) {
      expect(
        screen.getByRole('radio', { name: new RegExp(skin.label) }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole('radio', { name: /Puffin/ })).toBeChecked();
  });

  it('persists a skin choice', async () => {
    const user = userEvent.setup();
    save();
    renderAbout();
    await user.click(screen.getByRole('radio', { name: /Green Heron/ }));
    expect(parseSavedState(window.localStorage.getItem(STORAGE_KEY))?.settings.skin).toBe(
      'heron',
    );
  });

  it('toggles units and persists the choice', async () => {
    const user = userEvent.setup();
    save();
    renderAbout();

    const imperial = screen.getByRole('button', { name: 'in / oz' });
    const metric = screen.getByRole('button', { name: 'cm / g' });
    expect(imperial).toHaveAttribute('aria-pressed', 'true');

    await user.click(metric);
    expect(metric).toHaveAttribute('aria-pressed', 'true');
    expect(imperial).toHaveAttribute('aria-pressed', 'false');
    expect(parseSavedState(window.localStorage.getItem(STORAGE_KEY))?.settings.units).toBe(
      'metric',
    );
  });

  it('toggles the labor panel and persists the choice', async () => {
    const user = userEvent.setup();
    save();
    renderAbout();
    const toggle = screen.getByRole('checkbox', {
      name: /Show the labor chances panel from 34 weeks/,
    });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(
      parseSavedState(window.localStorage.getItem(STORAGE_KEY))?.settings.laborPanelEnabled,
    ).toBe(false);
  });

  it('carries the required statements', () => {
    save();
    renderAbout();
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
    expect(screen.getByText(/no ads and no paid tier/)).toBeInTheDocument();
    expect(screen.getByText(/must not be used commercially/)).toBeInTheDocument();
    expect(screen.getByText(/stored on (your|this) device only/i)).toBeInTheDocument();
    expect(screen.getByText(/no accounts, no analytics/)).toBeInTheDocument();
  });

  /**
   * ADR-005 defers the miscarriage "chance of continuing" panel to a later
   * version. About used to announce that, which told a reader about a feature
   * they cannot use and said "a later version" and "coming later" in one
   * breath. The deferral is recorded in the ADR; the product does not need to
   * carry it.
   */
  it('does not advertise features that are not built', () => {
    save();
    renderAbout();
    expect(screen.queryByText(/coming later/i)).toBeNull();
    expect(screen.queryByText(/chance of continuing/i)).toBeNull();
  });

  /**
   * The non-commercial statement used to justify itself with Macaulay Library
   * embed terms. Those embeds were removed; the Commons photographs that
   * replaced them permit commercial use, so the restriction is the project's
   * own choice and has to stop citing a licence that no longer applies.
   */
  it('states the non-commercial choice without citing a licence it does not rely on', () => {
    save();
    renderAbout();
    expect(screen.getByText(/must not be used commercially/)).toBeInTheDocument();
    expect(screen.queryByText(/Macaulay/i)).toBeNull();
  });

  /** ADR references are for the repository, not for the reader. */
  it('keeps internal document references out of the copy', () => {
    save();
    renderAbout();
    expect(screen.queryByText(/ADR-\d/)).toBeNull();
  });

  it('credits every source the project uses', () => {
    save();
    renderAbout();
    // No Macaulay credit any more, and there should not be one: the embed route
    // was abandoned (ADR-003) and every photograph now comes from Commons.
    expect(screen.queryByRole('link', { name: 'Macaulay Library' })).toBeNull();
    expect(screen.getByText(/Wikimedia Commons contributors/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Datayze' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Jukic et al. 2013' })).toBeInTheDocument();
    expect(screen.getByText(/Smith 2001/)).toBeInTheDocument();
    expect(screen.getByText(/CDC\/NCHS preterm share/)).toBeInTheDocument();
    expect(screen.getByText(/original text written for this app/)).toBeInTheDocument();
  });

  it('asks before forgetting, then clears storage', async () => {
    const user = userEvent.setup();
    save();
    renderAbout();

    await user.click(screen.getByRole('button', { name: 'Forget my data' }));
    expect(screen.getByText('Forget your saved date and settings?')).toBeInTheDocument();
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: 'Forget my data' }));
    await user.click(screen.getByRole('button', { name: 'Forget it' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  // About once claimed the model was calibrated to 6% past 42 weeks, a target
  // ADR-005 dropped. It must quote the same figure the labor screen does.
  it('states the post-term share the model implies, not the old target', () => {
    save();
    renderAbout();
    const share = `${(FIT_RESIDUALS.postTermShare * 100).toFixed(0)}% of pregnancies past 42`;
    expect(screen.getByText(new RegExp(share))).toBeInTheDocument();
    expect(screen.queryByText(/6% past 42 weeks/)).toBeNull();
  });

  it('disables the forget button when there is nothing saved', () => {
    renderAbout();
    expect(screen.getByRole('button', { name: 'Forget my data' })).toBeDisabled();
  });
});
