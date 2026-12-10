import { useState } from 'react';
import { CALIBRATION, FIT_RESIDUALS } from '../lib/laborProbability';
import { useAppState } from '../useAppState';
import './Settings.css';

/**
 * Everything the old About screen said below the settings: limitations, where
 * the numbers come from, credits, the non-commercial statement, and the privacy
 * copy with "Forget my data".
 *
 * It sits at the bottom of Setup now. The privacy copy stays here and out of
 * the date form above it (ADR-006): the form asks for the date, this explains
 * what happens to it.
 */
export function AboutContent() {
  const { forget, saved } = useAppState();
  const [confirmingForget, setConfirmingForget] = useState(false);

  return (
    <>
      <section className="section">
        <h2>Limitations</h2>
        <p>
          Fetal sizes are population averages. The labor chances are population statistics
          for singleton pregnancies with spontaneous onset, not a prediction about any one
          pregnancy. This is not medical advice. Talk to your clinician.
        </p>
      </section>

      <section className="section">
        <h2>Data sources</h2>
        <ul>
          <li>
            Fetal length and weight: the author&rsquo;s own table, drawn from{' '}
            <a href="https://datayze.com/">Datayze</a>. Fetal length is measured
            crown-to-rump through week 20 and head-to-heel from week 21.
          </li>
          <li>
            Due dates count 280 days from the first day of your last period, adjusted for
            your cycle length: a cycle longer than 28 days means later ovulation and a later
            due date.
          </li>
          <li>
            Labor model: a two-part fit, one bell curve for preterm labor and one for term
            labor, calibrated to Smith 2001 (median 283 days), the CDC/NCHS preterm share,
            and the spread of term gestation from{' '}
            <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC3777570/">
              Jukic et al. 2013
            </a>
            . Because it leaves out induction, it puts about{' '}
            {(FIT_RESIDUALS.postTermShare * 100).toFixed(0)}% of pregnancies past 42 weeks,
            against roughly {(CALIBRATION.postTermReferenceShare * 100).toFixed(0)}% in
            delivery records. Datayze inspired the feature; none of its data is used.
          </li>
          <li>The bird comparisons are the author&rsquo;s own pairings.</li>
        </ul>
      </section>

      <section className="section">
        <h2>Credits</h2>
        <ul>
          <li>
            Photographs: Wikimedia Commons contributors, credited and licensed on each
            image.
          </li>
          <li>Bird facts are original text written for this app.</li>
        </ul>
      </section>

      <section className="section">
        <h2>Non-commercial</h2>
        <p>This app carries no ads and no paid tier, and must not be used commercially.</p>
      </section>

      <section className="section section--last">
        <h2>Your data</h2>
        <p>
          Your date and your settings are stored on your device only. There are no accounts,
          no analytics, and no data transmission. The link you copy above only encodes your
          due date.
        </p>
        {confirmingForget ? (
          <div className="sheet">
            <p className="sheet__title">Forget your saved date and settings?</p>
            <div className="sheet__actions">
              <button
                type="button"
                className="btn"
                onClick={() => {
                  forget();
                  setConfirmingForget(false);
                }}
              >
                Forget it
              </button>
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() => {
                  setConfirmingForget(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="btn btn--quiet"
            disabled={!saved}
            onClick={() => {
              setConfirmingForget(true);
            }}
          >
            Forget my data
          </button>
        )}
      </section>
    </>
  );
}
