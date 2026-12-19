import React from "react";
import { useCustomer } from "../CustomerContext.jsx";
import { NUMBER_GROUPS, SELECT_FIELDS, TOGGLES } from "../fields.js";
import { Loading } from "./ui.jsx";

// Slider + number box. Optional fields get a checkbox that sets the value to "no data" (null).
function NumberField({ field, median, value, onChange }) {
  const empty = value === null || value === undefined;
  const decimals = field.step < 1 ? (field.step < 0.1 ? 2 : 1) : 0;
  const shown = empty ? "" : Number(Number(value).toFixed(decimals));
  return (
    <div className={`field ${empty ? "is-empty" : ""}`}>
      <label>
        {field.label}{field.unit && <span className="hint"> ({field.unit})</span>}
        {field.nullable && (
          <span className="none-toggle">
            <input type="checkbox" id={`n-${field.name}`} checked={empty} onChange={(e) => onChange(e.target.checked ? null : median)} />
            <label htmlFor={`n-${field.name}`}>{field.emptyLabel}</label>
          </span>
        )}
      </label>
      <div className="slider-row">
        <input type="range" disabled={empty} min={field.min} max={Math.max(field.max, empty ? 0 : value)} step={field.step} value={empty ? field.min : value}
          onChange={(e) => onChange(Number(e.target.value))} aria-label={field.label} />
        <input type="number" disabled={empty} min={field.min} step={field.step} value={shown}
          onChange={(e) => onChange(e.target.value === "" ? field.min : Number(e.target.value))} />
      </div>
    </div>
  );
}

const prettyOption = (s) => s;

// The full customer form used by every predict page.
export default function CustomerForm({ onSubmit, busy, submitLabel = "Predict" }) {
  const { options, values, actual, setField, reset, loadRandom } = useCustomer();
  if (!options || !values) return <Loading />;

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>
      <div className="form-tools">
        <button type="button" className="btn small" onClick={() => loadRandom(true).then(onSubmit)}>🎲 Random buyer</button>
        <button type="button" className="btn small" onClick={() => loadRandom(false).then(onSubmit)}>🎲 Random non-buyer</button>
        <button type="button" className="btn small ghost" onClick={reset}>Reset</button>
      </div>
      {actual !== null && (
        <div className={`pill ${actual ? "good" : "bad"}`}>Real customer from the dataset: {actual ? "intended to purchase" : "did not intend to purchase"}</div>
      )}

      <fieldset>
        <legend>Visit details</legend>
        <div className="select-grid">
          {SELECT_FIELDS.map((f) => (
            <div className="field" key={f.name}>
              <label>{f.label}</label>
              <select value={values[f.name]} onChange={(e) => setField(f.name, e.target.value)}>
                {options[f.source].map((o) => <option key={o} value={o}>{prettyOption(o)}</option>)}
              </select>
            </div>
          ))}
        </div>
        {TOGGLES.map((t) => (
          <label className="switch-row" key={t.name}>
            <input type="checkbox" checked={!!values[t.name]} onChange={(e) => setField(t.name, e.target.checked ? 1 : 0)} />
            <span>{t.label}</span>
          </label>
        ))}
      </fieldset>

      {NUMBER_GROUPS.map((group) => (
        <fieldset key={group.title}>
          <legend>{group.title}</legend>
          {group.note && <p className="muted small group-note">{group.note}</p>}
          {group.fields.map((f) => (
            <NumberField key={f.name} field={f} median={options.numeric_ranges[f.name].median} value={values[f.name]} onChange={(v) => setField(f.name, v)} />
          ))}
        </fieldset>
      ))}

      <button className="btn primary wide" type="submit" disabled={busy}>{busy ? "Working…" : submitLabel}</button>
    </form>
  );
}
