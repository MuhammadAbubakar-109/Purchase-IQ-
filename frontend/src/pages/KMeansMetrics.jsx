import React from "react";
import { Link } from "react-router-dom";
import { num, pct, useApi } from "../api.js";
import { LineChart, Scatter } from "../components/Charts.jsx";
import { Card, Loading, PageHeader, Stat } from "../components/ui.jsx";
import { CLUSTER_COLORS } from "../fields.js";

export default function KMeansMetrics() {
  const { data: m, error } = useApi("/api/metrics/kmeans");
  if (!m) return <Loading error={error} />;
  const ks = m.elbow.map((e) => e.k);

  return (
    <>
      <PageHeader title="K-Means · Metrics" subtitle={`${m.k} customer segments found in ${num(m.n_customers)} customers.`}
        actions={<Link className="btn" to="/kmeans">Find a segment</Link>} />

      <div className="stats two">
        {m.cards.map((c) => <Stat key={c.name} label={c.name} value={c.display} note={c.description} accent />)}
      </div>

      <div className="grid two">
        <Card title="Inertia (WCSS) by number of clusters" subtitle="Look for the “elbow” where the curve stops dropping quickly">
          <LineChart xTitle="Number of clusters (k)" yTitle="Inertia" markers xMin={2} xMax={8}
            series={[{ name: "Inertia", color: "var(--accent)", x: ks, y: m.elbow.map((e) => e.inertia) }]} />
        </Card>
        <Card title="Silhouette score by number of clusters" subtitle="Higher means better separated clusters">
          <LineChart xTitle="Number of clusters (k)" yTitle="Silhouette" markers xMin={2} xMax={8} yMin={0}
            series={[{ name: "Silhouette", color: "var(--teal)", x: ks, y: m.elbow.map((e) => e.silhouette) }]} />
        </Card>
      </div>

      <Card title="Segments" subtitle={`Final model uses k = ${m.k}`}>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Segment</th><th>Customers</th><th>Share</th><th>Intend to buy</th><th>Trust</th><th>Perceived value</th><th>Session (min)</th><th>Pages</th><th>Avg price</th><th>Carts abandoned</th><th>Loyalty</th></tr></thead>
            <tbody>
              {m.clusters.map((c) => (
                <tr key={c.cluster}>
                  <td><span className="dot" style={{ background: CLUSTER_COLORS[c.cluster % 4] }} /> <b>{c.name}</b></td>
                  <td>{num(c.size)}</td><td>{pct(c.share)}</td><td>{pct(c.purchase_rate)}</td><td>{num(c.trust, 2)}</td><td>{num(c.perceived_value, 2)}</td>
                  <td>{num(c.session_minutes, 1)}</td><td>{num(c.pages_viewed, 1)}</td><td>${num(c.price, 0)}</td>
                  <td>{c.abandon_rate === null ? "–" : pct(c.abandon_rate * 100, 0)}</td><td>{pct(c.loyalty_share, 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Customer map" subtitle="600 customers coloured by segment (PCA projection)">
        <Scatter points={m.map} colors={CLUSTER_COLORS} names={m.clusters.map((c) => c.name)} />
      </Card>
    </>
  );
}
