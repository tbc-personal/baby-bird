import { SkinPicker } from './SkinPicker';
import { useAppState } from '../useAppState';
import type { SkinId } from '../skins/ids';
import { hasSexedImages } from '../lib/images';
import type { BabySex } from '../lib/storage';
import './Settings.css';

/**
 * Display preferences: skin, units, the labor panel toggle, and (once any
 * week carries a male/female photo pair) the baby-sex photo choice.
 *
 * Lifted out of the old About screen when Setup and About merged. It is a
 * component rather than inline markup so that Setup reads as its four sections
 * — date, share, display, about — rather than as four hundred lines.
 */
export function SettingsPanel() {
  const { settings, updateSettings } = useAppState();

  return (
    <section className="section" aria-labelledby="display-heading">
      <h2 id="display-heading">Display</h2>

      <SkinPicker
        value={settings.skin}
        onChange={(skin: SkinId) => {
          updateSettings({ skin });
        }}
      />

      <div className="toggle">
        <span className="field__head" id="units-label">
          Units
        </span>
        <div className="segmented" role="group" aria-labelledby="units-label">
          <button
            type="button"
            aria-pressed={settings.units === 'imperial'}
            onClick={() => {
              updateSettings({ units: 'imperial' });
            }}
          >
            in / oz
          </button>
          <button
            type="button"
            aria-pressed={settings.units === 'metric'}
            onClick={() => {
              updateSettings({ units: 'metric' });
            }}
          >
            cm / g
          </button>
        </div>
      </div>

      <label className="toggle toggle--check">
        <input
          type="checkbox"
          checked={settings.laborPanelEnabled}
          onChange={(event) => {
            updateSettings({ laborPanelEnabled: event.target.checked });
          }}
        />
        <span>Show the labor chances panel from 34 weeks</span>
      </label>

      {hasSexedImages() ? <BabySexControl /> : null}
    </section>
  );
}

const BABY_SEX_OPTIONS: ReadonlyArray<{ value: BabySex; label: string }> = [
  { value: 'unknown', label: 'Not saying' },
  { value: 'male', label: 'Boy' },
  { value: 'female', label: 'Girl' },
];

/**
 * Which bird photo to show on the weeks that have a male/female pair. Hidden
 * until the data carries at least one pair (docs/plans/sexed-bird-photos.md).
 * The value never leaves the device: it is not in the share link.
 */
function BabySexControl() {
  const { settings, updateSettings } = useAppState();
  return (
    <div className="toggle">
      <span className="field__head" id="baby-sex-label">
        If you know
      </span>
      <p className="small toggle__help" id="baby-sex-help">
        Some birds look different depending on whether they are male or female. Tell us and
        we will show the matching one. Most species look the same either way, so a lot of
        weeks will not change.
      </p>
      <div
        className="segmented segmented--three"
        role="group"
        aria-labelledby="baby-sex-label"
        aria-describedby="baby-sex-help"
      >
        {BABY_SEX_OPTIONS.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={settings.babySex === option.value}
            onClick={() => {
              updateSettings({ babySex: option.value });
            }}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
