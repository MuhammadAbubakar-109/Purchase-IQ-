import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, pct, useApi } from "../api.js";
import { useCustomer } from "../CustomerContext.jsx";
import CustomerForm from "../components/CustomerForm.jsx";
import { Gauge } from "../components/Charts.jsx";
import { Bar, Card, PageHeader } from "../components/ui.jsx";
import { MODEL_INFO } from "../fields.js";

// Predict page for ONE classifier (decision-tree, naive-bayes, knn or svm).
export default function Predict({ slug }) {
  const { values } = useCustomer();
  const info = MODEL_INFO[slug];
  const metrics = useApi(`/api/metrics/${slug}`);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(values);
  latest.current = values;

  const run = useCallback(async () => {
    setBusy(true); setError(null);
    try { setResult(await api(`/api/predict/${slug}`, latest.current)); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }, [slug]);

  useEffect(() => { setResult(null); if (latest.current) run(); }, [slug, run, !!values]); // predict when the page opens

  const m = metrics.data;
  return (
    <>
      <PageHeader title={info.title} subtitle={info.blurb}
        actions={<Link className="btn" to={`/${slug}/metrics`}>View model metrics</Link>} />
      <div className="split">
        <Card title="Customer"><CustomerForm onSubmit={run} busy={busy} submitLabel={`Predict with ${info.title}`} /></Card>
        <div className="stack sticky">
          <Card title="Prediction">
            {error && <div className="state error">{error.message}</div>}
            {!result && !error && <div className="state">Describe the customer and press Predict.</div>}
            {result && (
              <div className="result">
                <div className={`verdict ${result.will_purchase ? "good" : "bad"}`}>{result.will_purchase ? "Likely to purchase" : "Unlikely to purchase"}</div>
                <Gauge value={result.purchase_probability} threshold={result.threshold * 100} positive={result.will_purchase} />
                <Bar label="Purchase" value={result.purchase_probability} text={pct(result.purchase_probability, 2)} color="var(--good)" />
                <Bar label="No purchase" value={result.no_purchase_probability} text={pct(result.no_purchase_probability, 2)} color="var(--bad)" />
                <p className="muted small">
                  The model predicts <b>Purchase</b> when the probability reaches its cut-off of <b>{pct(result.threshold * 100)}</b> (the dark tick on the gauge).
                  The cut-off is chosen to balance catching intending customers against false alarms, so it can differ from 50%.
                </p>
              </div>
            )}
          </Card>
          {m && (
            <Card title="How reliable is this model?" subtitle={`Measured on ${m.n_test.toLocaleString()} unseen customers`}>
              <div className="mini-stats">
                <div><b>{pct(m.accuracy)}</b><span>Accuracy</span></div>
                <div><b>{pct(m.recall)}</b><span>Recall</span></div>
                <div><b>{pct(m.f1_score)}</b><span>F1-score</span></div>
                <div><b>{m.roc_auc.toFixed(3)}</b><span>ROC-AUC</span></div>
              </div>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
