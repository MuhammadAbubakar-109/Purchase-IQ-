import React from "react";
import { Link } from "react-router-dom";
import { num, pct, useApi } from "../api.js";
import { ConfusionMatrix, LineChart } from "../components/Charts.jsx";
import { Bar, Card, Loading, PageHeader, Stat } from "../components/ui.jsx";

// Metrics page for the 4 classifiers.
export default function ClassifierMetrics({ slug }) {
  const { data: m, error } = useApi(`/api/metrics/${slug}`);
  if (!m) return <Loading error={error} />;
  const report = m.classification_report;
  const rows = ["No Purchase", "Purchase", "macro avg", "weighted avg"];

  return (
    <>
      <PageHeader title={`${m.model} · Metrics`}
        subtitle={`Measured on ${num(m.n_test)} customers the model never saw (trained on ${num(m.n_train)}). Always answering “No Purchase” would score ${pct(m.baseline_accuracy)} accuracy.`}
        actions={<Link className="btn" to={`/${slug}`}>Make a prediction</Link>} />

      <div className="stats five">
        {m.cards.map((c) => <Stat key={c.name} label={c.name} value={c.display} note={c.description} accent={c.name === "F1-score"} />)}
      </div>

      <div className="grid two">
        <Card title="Confusion Matrix" subtitle="Correct and incorrect predictions by class">
          <ConfusionMatrix labels={m.confusion_matrix.labels} matrix={m.confusion_matrix.matrix} />
        </Card>
        <Card title="ROC-AUC" subtitle="How well the model distinguishes between classes">
          <LineChart xMin={0} xMax={1} yMin={0} yMax={1} xTitle="False positive rate" yTitle="True positive rate" diagonal area
            series={[{ name: `${m.model} (AUC ${m.roc_auc.toFixed(3)})`, color: "var(--accent)", x: m.roc_curve.fpr, y: m.roc_curve.tpr }]} />
          <p className="muted small">The dashed line is random guessing (AUC 0.5). The closer the curve hugs the top-left corner, the better.</p>
        </Card>
      </div>

      <Card title="Classification Report" subtitle="Precision, recall and F1-score for each class">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Class</th><th>Precision</th><th>Recall</th><th>F1-score</th><th>Support</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r}><td><b>{r}</b></td><td>{report[r].precision.toFixed(2)}</td><td>{report[r].recall.toFixed(2)}</td>
                  <td>{report[r]["f1-score"].toFixed(2)}</td><td>{num(report[r].support)}</td></tr>
              ))}
              <tr><td><b>accuracy</b></td><td /><td /><td>{report.accuracy.toFixed(2)}</td><td>{num(report["macro avg"].support)}</td></tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid two">
        <Card title="Model settings">
          <dl className="facts">
            <dt>Decision cut-off</dt><dd>{pct(m.threshold * 100)} purchase probability (chosen to balance recall and false alarms)</dd>
            <dt>Training time</dt><dd>{m.training_time_sec} s</dd>
            {m.best_params && <><dt>Best k (neighbours)</dt><dd>{m.best_params.n_neighbors} · {m.best_params.weights} weights</dd></>}
          </dl>
        </Card>
        {m.feature_importance && (
          <Card title="What the tree relies on" subtitle="Share of the decision-making by feature">
            {m.feature_importance.map((f) => <Bar key={f.feature} label={f.feature} value={f.importance} max={Math.max(...m.feature_importance.map((x) => x.importance))} text={pct(f.importance)} />)}
          </Card>
        )}
      </div>
    </>
  );
}
