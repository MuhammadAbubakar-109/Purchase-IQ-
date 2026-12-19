import { useEffect, useState } from "react";

// Same-origin "/api" in development (Vite proxies it). Set VITE_API_URL to call a backend elsewhere.
const BASE = import.meta.env.VITE_API_URL || "";

// GET when there is no body, POST (JSON) when there is one.
export async function api(path, body) {
  const options = body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {};
  const response = await fetch(BASE + path, options);
  if (!response.ok) {
    let message = `Server error ${response.status}`;
    try {
      const detail = (await response.json()).detail;
      message = typeof detail === "string" ? detail : detail?.map((d) => `${d.loc.slice(1).join(".")}: ${d.msg}`).join("; ") || message;
    } catch (e) { /* keep the default message */ }
    throw new Error(message);
  }
  return response.json();
}

// Load a GET endpoint once: { data, error, loading }
export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let cancelled = false;
    setState({ data: null, error: null, loading: true });
    api(path).then(
      (data) => !cancelled && setState({ data, error: null, loading: false }),
      (error) => !cancelled && setState({ data: null, error, loading: false })
    );
    return () => { cancelled = true; };
  }, [path]);
  return state;
}

export const pct = (v, digits = 1) => `${Number(v).toFixed(digits)}%`;
export const num = (v, digits = 0) => Number(v).toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: digits });
