import React from "react";
import { Link } from "react-router-dom";
import { useApi, num, pct } from "../api.js";
import { Bar, Card, Loading, PageHeader, Stat } from "../components/ui.jsx";
import { CLUSTER_COLORS } from "../fields.js";

// A card of bars: purchase-intention rate per group
function RateCard({ title, subtitle, rows }) {
  const max = Math.max(...rows.map((r) => r.intention_rate)) * 1.15;
  return (
    <Card title={title} subtitle={subtitle}>
      {rows.map((r) => <Bar key={r.name} label={r.name} value={r.intention_rate} max={max} text={pct(r.intention_rate)} sub={`${num(r.customers)}`} />)}
    </Card>
  );
}

export default function Dashboard() {
  const { data: d, error } = useApi("/api/dashboard");
  if (!d) return <Loading error={error} />;
  const bestF1 = Math.max(...d.model_comparison.map((m) => m.f1_score));

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Which customers intend to purchase, and how well each model can tell them apart." />

      <div className="stats">
        <Stat label="Customers" value={num(d.total_customers)} note="visits in the dataset" />
        <Stat label="Intend to purchase" value={num(d.intending)} note="customers with purchase intention" />
        <Stat label="Purchase intention rate" value={pct(d.intention_rate)} note="share who intend to buy" accent />
        <Stat label="Avg session" value={`${d.avg_session_minutes} min`} note={`avg price $${num(d.avg_price, 0)}`} />
        <Stat label="First-time customers" value={pct(d.first_time_share)} note={`${pct(d.loyalty_share)} are loyalty members`} />
      </div>

      <div className="grid two">
        <RateCard title="By product category" subtitle="% of customers who intend to purchase (customers in the group)" rows={d.by_category} />
        <div className="stack">
          <RateCard title="By referral source" rows={d.by_referral} />
          <RateCard title="By device" rows={d.by_device} />
        </div>
      </div>
      <div className="grid two">
        <RateCard title="By payment method" rows={d.by_payment} />
        <div className="stack">
          <RateCard title="Loyalty programme" rows={d.by_loyalty} />
          <Card title="Customer segments" subtitle="Found by K-Means clustering">
            {d.segments.map((s, i) => (
              <Bar key={s.name} label={s.name} value={s.share} max={100} text={`${s.share}%`} color={CLUSTER_COLORS[i % 4]} sub={`${pct(s.purchase_rate, 0)} intend to buy`} />
            ))}
            <Link className="link" to="/kmeans">Open segment finder →</Link>
          </Card>
        </div>
      </div>

      <Card title="Model comparison" subtitle="Scores on customers the models never saw during training">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1-score</th><th>ROC-AUC</th><th /></tr></thead>
            <tbody>
              {d.model_comparison.map((m) => (
                <tr key={m.slug} className={m.f1_score === bestF1 ? "best" : ""}>
                  <td><b>{m.model}</b>{m.f1_score === bestF1 && <span className="tag">best F1</span>}</td>
                  <td>{pct(m.accuracy)}</td><td>{pct(m.precision)}</td><td>{pct(m.recall)}</td><td>{pct(m.f1_score)}</td><td>{m.roc_auc.toFixed(3)}</td>
                  <td className="right"><Link className="link" to={`/${m.slug}/metrics`}>Details →</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid two">
        <Card title="Try a prediction"><p className="muted">Describe a customer and see what each model expects.</p>
          <Link className="btn primary" to="/predict-all">Predict all models</Link></Card>
        <Card title="Warehouse robot game"><p className="muted">Watch the Q-learning robot deliver two packages, or race it yourself.</p>
          <Link className="btn primary" to="/robot">Open the game</Link></Card>
      </div>
    </>
  );
}
