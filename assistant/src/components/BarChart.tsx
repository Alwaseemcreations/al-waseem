import { useState } from "react";

/** Single-series horizontal bar chart: thin bars, value labels, hover tooltip and an accessible table. */
export default function BarChart({ rows, valueFormat = (n: number) => String(n), caption }: {
  rows: { label: string; value: number; note?: string }[];
  valueFormat?: (n: number) => string;
  caption: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <figure className="barchart">
      <figcaption className="sr-only">{caption}</figcaption>
      {showTable ? (
        <table className="table table-compact">
          <thead><tr><th>Item</th><th className="num">Value</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.label}><td>{r.label}</td><td className="num">{valueFormat(r.value)}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="bars" role="img" aria-label={caption + ": " + rows.map((r) => `${r.label} ${valueFormat(r.value)}`).join(", ")}>
          {rows.map((r, i) => (
            <div className={`bar-row ${hover === i ? "is-hover" : ""}`} key={r.label}
              onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}
              title={`${r.label}: ${valueFormat(r.value)}${r.note ? " — " + r.note : ""}`}>
              <span className="bar-label">{r.label}</span>
              <span className="bar-track">
                <span className="bar-fill" style={{ width: r.value ? `max(4px, ${(r.value / max) * 100}%)` : 0 }} />
              </span>
              <span className="bar-value">{valueFormat(r.value)}</span>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="link small" onClick={() => setShowTable(!showTable)}>{showTable ? "Show chart" : "Show as table"}</button>
    </figure>
  );
}
