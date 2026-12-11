import { useEffect, useMemo, useState } from 'react';
import {
  computeProgress,
  CONCEPTION_TO_DUE_DAYS,
  convertInputDate,
  DEFAULT_CYCLE_DAYS,
  formatIsoDate,
  formatWeeksAndDays,
  GESTATION_DAYS,
  MAX_CYCLE_DAYS,
  MIN_CYCLE_DAYS,
  parseIsoDate,
  validateInput,
  VALIDATION_MESSAGE,
  type Dating,
  type DatingMethod,
} from '../lib/gestation';
import { formatLongDate } from '../lib/dates';
import { hrefFor } from '../lib/router';
import type { SharedDate } from '../lib/storage';
import { useAppState } from '../useAppState';
import { navigate } from '../useRoute';
import { AboutContent } from '../components/AboutContent';
import { AppMark } from '../components/AppMark';
import { SettingsPanel } from '../components/SettingsPanel';
import { ShareLink } from '../components/ShareLink';
import { useDisclosure } from '../components/useDisclosure';
import '../components/InfoButton.css';
import './Setup.css';

const METHODS: ReadonlyArray<{
  id: DatingMethod;
  option: string;
  dateLabel: string;
  formula: string;
}> = [
  {
    id: 'lmp',
    option: 'Last menstrual period',
    dateLabel: 'First day of last period',
    formula: `due = date + ${GESTATION_DAYS} d + (cycle − ${DEFAULT_CYCLE_DAYS})`,
  },
  {
    id: 'conception',
    option: 'Conception date',
    dateLabel: 'Date of conception',
    formula: `due = date + ${CONCEPTION_TO_DUE_DAYS} d`,
  },
  {
    id: 'dueDate',
    option: 'Enter my due date',
    dateLabel: 'Due date',
    formula: 'as given',
  },
];

function methodInfo(id: DatingMethod) {
  const found = METHODS.find((method) => method.id === id);
  if (!found) throw new Error(`unknown dating method: ${id}`);
  return found;
}

/**
 * Setup, which since v0.1.0 is also About: one page, four sections, in the order
 * you need them. The date comes first because it is the only thing the app
 * cannot work without; display settings, sources, and credits sit underneath it,
 * where they are reachable but not in the way.
 *
 * Merging the two screens is what turned the bottom bar from four tabs into
 * three, and what turned this tab's label into the sliders mark.
 */
export function SetupScreen({ today, shared }: { today: Date; shared: SharedDate | null }) {
  const { saved, save } = useAppState();

  const [method, setMethod] = useState<DatingMethod>(
    () => shared?.method ?? saved?.method ?? 'lmp',
  );
  const [rawDate, setRawDate] = useState<string>(
    () => shared?.inputDate ?? saved?.inputDate ?? '',
  );
  /**
   * Cycle length, asked for in LMP mode only. Naegele's rule assumes 28 days;
   * a longer cycle means later ovulation and a later due date. It is kept in
   * state even when another method is selected so that switching to LMP and
   * back does not lose it.
   */
  const [cycleLength, setCycleLength] = useState<number>(
    () => saved?.cycleLength ?? DEFAULT_CYCLE_DAYS,
  );
  /**
   * A shared link that would overwrite an existing saved date asks first
   * (ADR-006). Declining restores what was already stored.
   */
  const [askingToReplace, setAskingToReplace] = useState(
    () => shared !== null && saved !== null && shared.inputDate !== saved.inputDate,
  );

  const error = validateInput(method, rawDate, today);
  const parsed = error ? null : parseIsoDate(rawDate);
  const dating: Dating | null = parsed ? { method, inputDate: parsed, cycleLength } : null;
  const progress = dating ? computeProgress(dating, today) : null;

  // Switching the method converts the date rather than clearing it, so the same
  // pregnancy stays selected (ADR-002 "Consequences").
  function changeMethod(next: DatingMethod) {
    const current = parseIsoDate(rawDate);
    setMethod(next);
    if (current) {
      setRawDate(formatIsoDate(convertInputDate(method, next, current, cycleLength)));
    }
  }

  const info = methodInfo(method);
  const methodHelp = useDisclosure();

  const derivedLine = useMemo(() => {
    if (!progress) return null;
    // In due-date mode the preview shows the derived period date instead of the
    // due date the user just typed (mockup 1, third note).
    return method === 'dueDate'
      ? {
          label: 'Counting from',
          value: formatLongDate(progress.lmpEquivalent),
        }
      : { label: 'Due date', value: formatLongDate(progress.dueDate) };
  }, [progress, method]);

  const canSubmit = error === null && progress !== null && !askingToReplace;

  return (
    <>
      <h1 className="appname">
        <AppMark />
        Nestling
      </h1>
      <p className="small setup__tagline">
        The pregnancy tracking app for bird lovers.
      </p>

      {askingToReplace && shared && saved ? (
        <ReplaceSheet
          onReplace={() => {
            setMethod(shared.method);
            setRawDate(shared.inputDate);
            setAskingToReplace(false);
          }}
          onKeep={() => {
            setMethod(saved.method);
            setRawDate(saved.inputDate);
            setAskingToReplace(false);
          }}
        />
      ) : null}

      <form
        className="setup__form section"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit || !parsed) return;
          save(method, formatIsoDate(parsed), cycleLength);
          navigate(hrefFor({ name: 'today' }));
        }}
      >
        <div ref={methodHelp.containerRef}>
          <div className="field">
            <span className="field__head">
              <label htmlFor="method">Count from</label>
              <button
                className="info__button"
                aria-label="How each method is calculated"
                {...methodHelp.triggerProps}
              >
                i
              </button>
            </span>
            <select
              id="method"
              className="ctl"
              value={method}
              onChange={(event) => {
                changeMethod(event.target.value as DatingMethod);
              }}
            >
              {METHODS.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.option}
                </option>
              ))}
            </select>
          </div>
          <div className="info__panel" {...methodHelp.panelProps}>
            {METHODS.map((entry) => (
              <div key={entry.id}>
                <span>{entry.option}</span>
                <span className="mono">{entry.formula}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="field">
          <label className="field__head" htmlFor="date">
            {info.dateLabel}
          </label>
          <input
            id="date"
            className="ctl"
            type="date"
            value={rawDate}
            {...(error && rawDate !== '' ? { 'aria-invalid': true } : {})}
            aria-describedby={error && rawDate !== '' ? 'date-error' : undefined}
            onChange={(event) => {
              setRawDate(event.target.value);
            }}
          />
          {error && rawDate !== '' ? (
            <p className="field__error" id="date-error" role="alert">
              {VALIDATION_MESSAGE[error.kind]}
            </p>
          ) : null}
        </div>

        {method === 'lmp' ? (
          <div className="field">
            <label className="field__head" htmlFor="cycle">
              Typical cycle length
            </label>
            <div className="cycle">
              <input
                id="cycle"
                className="ctl cycle__input"
                type="number"
                inputMode="numeric"
                min={MIN_CYCLE_DAYS}
                max={MAX_CYCLE_DAYS}
                step={1}
                value={cycleLength}
                aria-describedby="cycle-help"
                onChange={(event) => {
                  const next = Number(event.target.value);
                  if (Number.isFinite(next)) setCycleLength(next);
                }}
              />
              <span className="cycle__unit">days</span>
            </div>
            <p className="field__help small" id="cycle-help">
              First day of one period to the first day of the next, not how long the
              bleeding lasts. Leave it at 28 if you are not sure.
            </p>
          </div>
        ) : null}

        <div className="preview">
          <div>
            <div className="preview__label">{derivedLine?.label ?? 'Due date'}</div>
            <div className="preview__value">{derivedLine?.value ?? '—'}</div>
          </div>
          <div>
            <div className="preview__label">Today you are</div>
            <div className="preview__value">
              {progress ? previewProgress(progress) : '—'}
            </div>
          </div>
        </div>

        <button className="btn" type="submit" disabled={!canSubmit}>
          Show me my nestling
        </button>
      </form>

      {saved && dating ? (
        <div className="section">
          <ShareLink dating={dating} />
        </div>
      ) : null}

      <SettingsPanel />
      <AboutContent />
    </>
  );
}

function previewProgress(progress: ReturnType<typeof computeProgress>): string {
  if (progress.status === 'invalid') return 'not started yet';
  return formatWeeksAndDays(progress);
}

function ReplaceSheet({
  onReplace,
  onKeep,
}: {
  onReplace: () => void;
  onKeep: () => void;
}) {
  // Focus the sheet when it appears so a keyboard user lands on the question.
  useEffect(() => {
    document.getElementById('replace-sheet')?.focus();
  }, []);

  return (
    <div
      className="sheet"
      id="replace-sheet"
      role="dialog"
      aria-modal="false"
      aria-labelledby="replace-title"
      tabIndex={-1}
    >
      <p className="sheet__title" id="replace-title">
        Replace your saved date with the shared one?
      </p>
      <div className="sheet__actions">
        <button type="button" className="btn" onClick={onReplace}>
          Use the shared date
        </button>
        <button type="button" className="btn btn--quiet" onClick={onKeep}>
          Keep mine
        </button>
      </div>
    </div>
  );
}
