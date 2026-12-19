import React from "react";
import { Link } from "react-router-dom";
import { num, useApi } from "../api.js";
import { LineChart } from "../components/Charts.jsx";
import { Card, Loading, PageHeader, Stat } from "../components/ui.jsx";

const CHARTS = [
  ["average_reward", "Average reward per episode", "Reward", "var(--accent)"],
  ["success_rate", "Success rate (%)", "Success %", "var(--good)"],
  ["average_steps", "Average episode length", "Steps", "var(--amber)"],
  ["epsilon", "Exploration rate (epsilon)", "Epsilon", "var(--teal)"],
];
const ROWS = [
  ["success_rate", "Success Rate (%)", (v) => `${v.toFixed(1)}%`],
  ["average_reward", "Average Reward", (v) => v.toFixed(1)],
  ["maximum_reward", "Maximum Reward", (v) => v],
  ["minimum_reward", "Minimum Reward", (v) => v],
  ["average_steps", "Average Steps (successful games)", (v) => (v === null ? "–" : v.toFixed(1))],
  ["completion_rate", "Completion Rate (%)", (v) => `${v.toFixed(1)}%`],
  ["package_collection_rate", "Package Collection Rate (%)", (v) => `${v.toFixed(1)}%`],
  ["average_episode_length", "Average Episode Length", (v) => v.toFixed(1)],
];

export default function RobotMetrics() {
  const { data: rl, error } = useApi("/api/rl/metrics");
  if (!rl) return <Loading error={error} />;
  const c = rl.learning_curve, h = rl.hyperparameters;
  const headline = rl.cards.filter((x) => ["Success Rate (%)", "Average Reward", "Average Steps", "Training Time"].includes(x.metric));

  return (
    <>
      <PageHeader title="Q-Learning Warehouse Robot · Metrics" subtitle={`Trained for ${num(h.episodes)} episodes. Headline numbers come from 1,000 evaluation games with no exploring.`}
        actions={<Link className="btn" to="/robot">Play the game</Link>} />

      <div className="stats">
        {headline.map((x) => <Stat key={x.metric} label={x.metric} value={x.display} note={x.description} accent={x.metric.startsWith("Success")} />)}
      </div>

      <Card title="All metrics">
        <div className="table-wrap">
          <table>
            <thead><tr><th>Metric</th><th>Description</th><th>Desired result</th><th className="right">Value</th></tr></thead>
            <tbody>
              {rl.cards.map((x) => (
                <tr key={x.metric}><td><b>{x.metric}</b></td><td>{x.description}</td><td><span className="tag neutral">{x.desired}</span></td><td className="right"><b>{x.display}</b></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid two">
        {CHARTS.map(([key, title, yTitle, color]) => (
          <Card key={key} title={title} subtitle="Average over blocks of 50 training episodes">
            <LineChart xTitle="Training episode" yTitle={yTitle} area series={[{ name: yTitle, color, x: c.episode, y: c[key] }]} />
          </Card>
        ))}
      </div>

      <div className="grid two">
        <Card title="Training vs evaluation" subtitle="Training includes random exploration; evaluation is the greedy robot">
          <div className="table-wrap">
            <table>
              <thead><tr><th>Metric</th><th className="right">Training</th><th className="right">Evaluation</th></tr></thead>
              <tbody>
                {ROWS.map(([key, label, f]) => (
                  <tr key={key}><td>{label}</td><td className="right">{f(rl.training[key])}</td><td className="right"><b>{f(rl.evaluation[key])}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Settings">
          <dl className="facts">
            <dt>Learning rate (alpha)</dt><dd>{h.alpha}</dd>
            <dt>Discount (gamma)</dt><dd>{h.gamma}</dd>
            <dt>Epsilon</dt><dd>{h.epsilon_start} → {h.epsilon_min} (× {h.epsilon_decay} per episode)</dd>
            <dt>Max steps per episode</dt><dd>{h.max_steps}</dd>
            <dt>Final epsilon</dt><dd>{rl.final_epsilon}</dd>
            <dt>Training time</dt><dd>{rl.training_time_sec} s</dd>
          </dl>
        </Card>
      </div>
    </>
  );
}
