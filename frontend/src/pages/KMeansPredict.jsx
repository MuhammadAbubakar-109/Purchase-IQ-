import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, num, pct } from "../api.js";
import { useCustomer } from "../CustomerContext.jsx";
import CustomerForm from "../components/CustomerForm.jsx";
import { Scatter } from "../components/Charts.jsx";
import { Card, PageHeader } from "../components/ui.jsx";
import { CLUSTER_COLORS } from "../fields.js";

export default function KMeansPredict() {
  const { values } = useCustomer();
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef(values);
  latest.current = values;

  const run = useCallback(async () => {
    setBusy(true); setError(null);
    try { setResult(await api("/api/cluster", latest.current)); }
    catch (e) { setError(e); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { if (latest.current) run(); }, [run, !!values]);

  const p = result?.profile;
  return (
    <>
      <PageHeader title="K-Means Clustering" subtitle="Groups customers with similar attitudes and behaviour into segments, without looking at the purchase outcome."
        actions={<Link className="btn" to="/kmeans/metrics">View model metrics</Link>} />
      <div className="split">
        <Card title="Customer"><CustomerForm onSubmit={run} busy={busy} submitLabel="Find segment" /></Card>
        <div className="stack sticky">
          {error && <div className="state error">{error.message}</div>}
          {!result && !error && <Card><div className="state">Describe the customer and press Find segment.</div></Card>}
          {result && (
            <>
              <Card>
                <div className="segment-head" style={{ borderColor: CLUSTER_COLORS[result.cluster % 4] }}>
                  <span className="dot" style={{ background: CLUSTER_COLORS[result.cluster % 4] }} />
                  <div><div className="muted small">Cluster {result.cluster}</div><div className="segment-name">{result.segment}</div></div>
                </div>
                <div className="mini-stats">
                  <div><b>{pct(p.purchase_rate)}</b><span>intend to purchase</span></div>
                  <div><b>{pct(p.share)}</b><span>of all customers</span></div>
                  <div><b>{num(p.session_minutes, 1)}</b><span>session minutes</span></div>
                  <div><b>{p.abandon_rate === null ? "–" : pct(p.abandon_rate * 100, 0)}</b><span>carts abandoned</span></div>
                </div>
                <p className="muted small">Distance to the cluster centre: {result.distance_to_centre} (smaller = more typical for the segment).</p>
              </Card>
              <Card title="Customer map" subtitle="600 customers, squeezed to two dimensions (PCA)">
                <Scatter points={result.map} colors={CLUSTER_COLORS} highlight={result.point} names={result.clusters.map((c) => c.name)} />
              </Card>
            </>
          )}
        </div>
      </div>
    </>
  );
}
