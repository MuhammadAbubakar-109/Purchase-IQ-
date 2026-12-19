import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, pct } from "../api.js";
import { useCustomer } from "../CustomerContext.jsx";
import CustomerForm from "../components/CustomerForm.jsx";
import { Bar, Card, PageHeader } from "../components/ui.jsx";

export default function PredictAll() {
  const { values } = useCustomer();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(values);
  latest.current = values;

  const run = useCallback(async () => {
    setBusy(true); setError(null);
    try { setResult(await api("/api/predict/all", latest.current)); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { if (latest.current) run(); }, [run, !!values]);

  const split = result?.consensus === "Split decision";
  return (
    <>
      <PageHeader title="Predict All (Compare)" subtitle="The same customer, judged by all four models side by side." />
      <div className="split">
        <Card title="Customer"><CustomerForm onSubmit={run} busy={busy} submitLabel="Compare all models" /></Card>
        <div className="stack sticky">
          {error && <div className="state error">{error.message}</div>}
          {!result && !error && <Card><div className="state">Describe the customer and press Compare.</div></Card>}
          {result && (
            <>
              <Card>
                <div className={`verdict big ${split ? "warn" : result.consensus === "Purchase" ? "good" : "bad"}`}>
                  {split ? "Split decision" : result.consensus === "Purchase" ? "Models agree: likely to purchase" : "Models agree: unlikely to purchase"}
                </div>
                <p className="muted center">{result.purchase_votes} of {result.total_models} models predict a purchase · average probability <b>{pct(result.average_purchase_probability)}</b></p>
              </Card>
              <Card title="Model by model">
                {result.predictions.map((p) => (
                  <div className="compare-row" key={p.slug}>
                    <div className="compare-head">
                      <b>{p.model}</b>
                      <span className={`pill ${p.will_purchase ? "good" : "bad"}`}>{p.prediction}</span>
                    </div>
                    <Bar label="" value={p.purchase_probability} text={pct(p.purchase_probability)} color={p.will_purchase ? "var(--good)" : "var(--bad)"} sub="" />
                    <div className="muted small">Cut-off {pct(p.threshold * 100)} · <Link className="link" to={`/${p.slug}/metrics`}>model metrics</Link></div>
                  </div>
                ))}
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
