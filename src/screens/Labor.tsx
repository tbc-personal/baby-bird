import {
  cdf,
  conditionalProbabilityInWindow,
  CALIBRATION,
  FIT_RESIDUALS,
  LABOR_PANEL_FROM_DAY,
  mostLikelyDayFrom,
} from '../lib/laborProbability';
import {
  computeProgress,
  GESTATION_DAYS,
  parseIsoDate,
  TRIMESTER_LABEL,
} from '../lib/gestation';
import { formatShortDate } from '../lib/dates';
import { hrefFor } from '../lib/router';
import { LaborCurve } from '../components/LaborCurve';
import { formatPercent } from '../lib/percent';
import { datingFrom } from '../lib/storage';
import { useAppState } from '../useAppState';
import { EmptyState } from './Today';
import { addDays } from 'date-fns';
import './Labor.css';

/**
 * Mockup 4. Reached from the card on Today, so the Today tab stays selected
 * (see `activeTab` in lib/router.ts).
 */
export function LaborScreen({ today }: { today: Date }) {
  const { saved, settings, updateSettings } = useAppState();
  if (!saved) return null;

  const inputDate = parseIsoDate(saved.inputDate);
  if (!inputDate) return null;

  const progress = computeProgress(datingFrom(saved, inputDate), today);
  const { gestationalDays } = progress;

  /*
   * Today only links here from 34w0d, but #/labor still resolves earlier from a
   * bookmark or a typed URL. The model has nothing useful to say before then:
   * the curve starts at 34 weeks, so the today marker sat pinned to its left
   * edge, and "0% have started labor" read as a finding rather than an artefact.
   */
  if (gestationalDays < LABOR_PANEL_FROM_DAY) {
    const opens = addDays(progress.lmpEquivalent, LABOR_PANEL_FROM_DAY);
    return (
      <>
        <div className="meta">
          <a href={hrefFor({ name: 'today' })}>← Today</a>
        </div>
        <EmptyState
          title={'Labor chances start at 34\u00a0weeks'}
          body={`This panel opens on ${formatShortDate(opens)}.`}
        />
      </>
    );
  }

  const next7 = conditionalProbabilityInWindow(gestationalDays, gestationalDays + 7);
  const byDueDate = conditionalProbabilityInWindow(gestationalDays, GESTATION_DAYS);
  const likelyDay = mostLikelyDayFrom(gestationalDays);
  const likelyDate = addDays(progress.lmpEquivalent, likelyDay);

  return (
    <>
      <div className="meta">
        <a href={hrefFor({ name: 'today' })}>← Today</a>
        <span className="mono">
          {progress.trimester ? TRIMESTER_LABEL[progress.trimester] : ''} · {progress.weeks}{' '}
          w {progress.days} d
        </span>
      </div>

      <div className="kpi">
        <p className="big kpi__figure">{formatPercent(next7)}</p>
        <p className="small">
          chance labor starts on its own in the next 7 days, given you&rsquo;re still
          pregnant today
        </p>
      </div>

      <div className="dims">
        <div className="dim">
          <b className="mono">{formatPercent(Math.max(byDueDate, 0))}</b>
          <span>by your due date</span>
        </div>
        <div className="dim">
          <b className="mono">{formatShortDate(likelyDate)}</b>
          <span>most likely single day</span>
        </div>
      </div>

      <LaborCurve gestationalDays={gestationalDays} dueDay={GESTATION_DAYS} />

      <div className="caveat">
        <p>
          Population averages for singleton pregnancies with spontaneous onset, with no
          induction or scheduled caesarean. Not a prediction for you, and not medical
          advice.
        </p>
        <p>
          The curve is two overlaid bell curves, one for preterm labor and one for term
          labor, fitted to three published figures: a median of {CALIBRATION.medianDay} days
          after your period date (<a href={CALIBRATION.medianSource}>Smith 2001</a>), a{' '}
          {(CALIBRATION.pretermShare * 100).toFixed(1)}% chance of labor before 37 weeks,
          derived from the <a href={CALIBRATION.cdcSource}>CDC preterm birth rate</a> for{' '}
          {CALIBRATION.cdcYear} by removing multiples and deliveries that were induced or
          scheduled, and a spread of {CALIBRATION.termSd} days around the median (
          <a href={CALIBRATION.jukicSource}>Jukic 2013</a>). Because it contains no
          induction at all, it runs longer than delivery records do: it puts about{' '}
          {(FIT_RESIDUALS.postTermShare * 100).toFixed(0)}% of pregnancies past 42 weeks,
          against roughly {(CALIBRATION.postTermReferenceShare * 100).toFixed(0)}% observed.
        </p>
        <p className="caveat__stat">
          {Math.round(cdf(gestationalDays) * 100)}% have started labor by this point.
        </p>
        <button
          type="button"
          className="btn btn--quiet"
          onClick={() => {
            updateSettings({ laborPanelEnabled: false });
          }}
          disabled={!settings.laborPanelEnabled}
        >
          {settings.laborPanelEnabled
            ? 'Hide this panel'
            : 'Hidden. Turn it back on in About'}
        </button>
      </div>
    </>
  );
}
