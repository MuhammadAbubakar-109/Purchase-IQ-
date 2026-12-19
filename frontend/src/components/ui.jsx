import React from "react";

export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="page-header">
    <div>
      <h1>{title}</h1>
      {subtitle && <p className="muted">{subtitle}</p>}
    </div>
    {actions && <div className="actions">{actions}</div>}
  </div>
);

export const Card = ({ title, subtitle, children, className = "" }) => (
  <section className={`card ${className}`}>
    {(title || subtitle) && (
      <div className="card-head">
        {title && <h2>{title}</h2>}
        {subtitle && <p className="muted small">{subtitle}</p>}
      </div>
    )}
    {children}
  </section>
);

export const Stat = ({ label, value, note, accent }) => (
  <div className={`stat ${accent ? "accent" : ""}`}>
    <div className="stat-label">{label}</div>
    <div className="stat-value">{value}</div>
    {note && <div className="stat-note">{note}</div>}
  </div>
);

export const Loading = ({ error }) =>
  error ? <div className="state error">Could not load: {error.message}</div> : <div className="state">Loading…</div>;

// A horizontal bar with a value label
export const Bar = ({ label, value, max = 100, text, color = "var(--accent)", sub }) => (
  <div className="bar-row">
    <div className="bar-label">{label}{sub && <span className="muted small"> {sub}</span>}</div>
    <div className="bar-track"><div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} /></div>
    <div className="bar-value">{text ?? `${value}%`}</div>
  </div>
);
