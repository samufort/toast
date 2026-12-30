import { useId, useState, type ReactNode } from 'react';

/**
 * Plain HTML/SVG chart primitives for the dashboard, following the dataviz
 * method: thin marks (≤ 24px), 4px rounded data-end, one hue for magnitude,
 * status hues reserved for state, text in text tokens, hover tooltip on every
 * mark, and a table view behind a toggle so nothing is color- or hover-gated.
 */

// ---------- stat tile ----------

export function StatTile({
  label,
  value,
  hint,
  tone = 'neutral',
  onClick,
}: {
  label: string;
  value: string;
  hint?: string;
  tone?: 'neutral' | 'warning' | 'danger' | 'success';
  onClick?: () => void;
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`stat stat--${tone} ${onClick ? 'stat--clickable' : ''}`}
      onClick={onClick}
      {...(onClick ? { type: 'button' as const } : {})}
    >
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
      {hint && <span className="stat__hint">{hint}</span>}
    </Tag>
  );
}

// ---------- card with chart / table toggle ----------

export function ChartCard({
  title,
  subtitle,
  chart,
  empty,
  action,
}: {
  title: string;
  subtitle?: string;
  chart: ReactNode;
  /** Shown instead of the chart when there is nothing to plot. */
  empty?: boolean;
  action?: ReactNode;
}) {
  return (
    <section className="card viz-card">
      <div className="card__header viz-card__header">
        <div>
          <div className="card__title">{title}</div>
          {subtitle && <div className="viz-card__subtitle">{subtitle}</div>}
        </div>
        {action && <div className="viz-card__tools">{action}</div>}
      </div>
      <div className="card__body viz-card__body">
        {empty ? <p className="muted">Aucune donnée.</p> : chart}
      </div>
    </section>
  );
}

// ---------- tooltip ----------

function Tip({
  title,
  rows,
}: {
  title: string;
  rows: { key?: string; label: string; value: string }[];
}) {
  return (
    <div className="viz-tip" role="tooltip">
      <div className="viz-tip__title">{title}</div>
      {rows.map((r, i) => (
        <div key={i} className="viz-tip__row">
          {r.key && <span className="viz-tip__key" style={{ background: r.key }} />}
          <span className="viz-tip__value">{r.value}</span>
          <span className="viz-tip__label">{r.label}</span>
        </div>
      ))}
    </div>
  );
}

// ---------- horizontal bar list (single series, magnitude) ----------

export type BarDatum = { key: string; label: string; value: number; secondary?: string };

export function BarList({
  data,
  format = (v) => String(v),
  color = 'var(--viz-accent)',
  onSelect,
}: {
  data: BarDatum[];
  format?: (v: number) => string;
  color?: string;
  onSelect?: (d: BarDatum) => void;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="barlist" onMouseLeave={() => setHover(null)}>
      {data.map((d) => {
        const pct = (d.value / max) * 100;
        const Row = onSelect ? 'button' : 'div';
        return (
          <li key={d.key} className="barlist__row">
            <Row
              className={`barlist__hit ${hover === d.key ? 'is-hover' : ''}`}
              onMouseEnter={() => setHover(d.key)}
              onFocus={() => setHover(d.key)}
              onBlur={() => setHover(null)}
              onClick={onSelect ? () => onSelect(d) : undefined}
              {...(onSelect ? { type: 'button' as const } : { tabIndex: 0 })}
              aria-label={`${d.label} : ${format(d.value)}`}
            >
              <span className="barlist__label" title={d.label}>
                {d.label}
              </span>
              <span className="barlist__track">
                <span className="barlist__bar" style={{ width: `${pct}%`, background: color }} />
              </span>
              <span className="barlist__value">{format(d.value)}</span>
            </Row>
            {hover === d.key && (
              <Tip
                title={d.label}
                rows={[{ key: color, label: d.secondary ?? '', value: format(d.value) }]}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- stacked horizontal bars (2 series, status) ----------

export type StackDatum = { key: string; label: string; a: number; b: number };

export function StackedBarList({
  data,
  seriesA,
  seriesB,
  colorA = 'var(--viz-danger)',
  colorB = 'var(--viz-accent)',
}: {
  data: StackDatum[];
  seriesA: string;
  seriesB: string;
  colorA?: string;
  colorB?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.a + d.b));
  return (
    <div>
      <div className="viz-legend" aria-hidden>
        <span className="viz-legend__item">
          <span className="viz-legend__swatch" style={{ background: colorA }} />
          {seriesA}
        </span>
        <span className="viz-legend__item">
          <span className="viz-legend__swatch" style={{ background: colorB }} />
          {seriesB}
        </span>
      </div>
      <ul className="barlist" onMouseLeave={() => setHover(null)}>
        {data.map((d) => {
          const pa = (d.a / max) * 100;
          const pb = (d.b / max) * 100;
          return (
            <li key={d.key} className="barlist__row">
              <div
                className={`barlist__hit ${hover === d.key ? 'is-hover' : ''}`}
                tabIndex={0}
                onMouseEnter={() => setHover(d.key)}
                onFocus={() => setHover(d.key)}
                onBlur={() => setHover(null)}
                aria-label={`${d.label} : ${d.a} ${seriesA}, ${d.b} ${seriesB}`}
              >
                <span className="barlist__label" title={d.label}>
                  {d.label}
                </span>
                <span className="barlist__track barlist__track--stack">
                  {d.a > 0 && (
                    <span
                      className="barlist__seg"
                      style={{ width: `${pa}%`, background: colorA }}
                    />
                  )}
                  {d.b > 0 && (
                    <span
                      className="barlist__seg"
                      style={{ width: `${pb}%`, background: colorB }}
                    />
                  )}
                </span>
                <span className="barlist__value">
                  {d.a > 0 && <strong className="text-danger">{d.a}</strong>}
                  {d.a > 0 && d.b > 0 && ' · '}
                  {d.b > 0 && d.b}
                </span>
              </div>
              {hover === d.key && (
                <Tip
                  title={d.label}
                  rows={[
                    { key: colorA, label: seriesA, value: String(d.a) },
                    { key: colorB, label: seriesB, value: String(d.b) },
                  ]}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------- column chart (single series over time) ----------

export function ColumnChart({
  data,
  labelOf,
  format = (v) => String(v),
  color = 'var(--viz-accent)',
}: {
  data: { key: string; value: number }[];
  labelOf: (key: string) => string;
  format?: (v: number) => string;
  color?: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 640;
  const H = 180;
  const padL = 32;
  const padB = 24;
  const padT = 8;
  const plotW = W - padL - 8;
  const plotH = H - padB - padT;
  const max = Math.max(1, ...data.map((d) => d.value));
  const niceMax = niceCeil(max);
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.min(24, slot * 0.6);
  const ticks = [0, niceMax / 2, niceMax];
  const lastIdx = data.length - 1;

  return (
    <div className="colchart" onMouseLeave={() => setHover(null)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="colchart__svg"
        role="img"
        aria-labelledby={`${id}-t`}
      >
        <title id={`${id}-t`}>Évolution mensuelle</title>
        {ticks.map((t) => {
          const y = padT + plotH - (t / niceMax) * plotH;
          return (
            <g key={t}>
              <line x1={padL} x2={W - 8} y1={y} y2={y} className="colchart__grid" />
              <text x={padL - 6} y={y + 3} className="colchart__tick" textAnchor="end">
                {format(t)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = (d.value / niceMax) * plotH;
          const x = padL + i * slot + (slot - barW) / 2;
          const y = padT + plotH - h;
          const r = Math.min(4, h / 2);
          const showLabel = i === lastIdx || d.value === max;
          return (
            <g key={d.key}>
              <rect
                x={padL + i * slot}
                y={padT}
                width={slot}
                height={plotH}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${labelOf(d.key)} : ${format(d.value)}`}
              />
              {h > 0 && (
                <path
                  d={`M${x},${padT + plotH} v${-(h - r)} a${r},${r} 0 0 1 ${r},${-r} h${barW - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - r} z`}
                  fill={color}
                  opacity={hover === null || hover === i ? 1 : 0.55}
                  pointerEvents="none"
                />
              )}
              {showLabel && d.value > 0 && (
                <text x={x + barW / 2} y={y - 4} className="colchart__label" textAnchor="middle">
                  {format(d.value)}
                </text>
              )}
              {(i % Math.ceil(data.length / 12) === 0 || i === lastIdx) && (
                <text x={x + barW / 2} y={H - 6} className="colchart__tick" textAnchor="middle">
                  {labelOf(d.key)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && data[hover] && (
        <div
          className="colchart__tip"
          style={{ left: `${((padL + hover * slot + slot / 2) / W) * 100}%` }}
        >
          <Tip
            title={labelOf(data[hover].key)}
            rows={[{ key: color, label: '', value: format(data[hover].value) }]}
          />
        </div>
      )}
    </div>
  );
}

function niceCeil(n: number): number {
  if (n <= 5) return 5;
  const p = Math.pow(10, Math.floor(Math.log10(n)));
  const f = n / p;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
  return nice * p;
}

// ---------- meter ----------

export function Meter({
  label,
  used,
  max,
  onClick,
}: {
  label: string;
  used: number;
  max: number;
  onClick?: () => void;
}) {
  const ratio = max > 0 ? used / max : 0;
  const pct = Math.min(100, ratio * 100);
  const tone = ratio > 1 ? 'danger' : ratio >= 0.9 ? 'warning' : 'ok';
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      className={`meter meter--${tone} ${onClick ? 'meter--clickable' : ''}`}
      onClick={onClick}
      {...(onClick ? { type: 'button' as const } : {})}
      aria-label={`${label} : ${used} sur ${max} postes`}
    >
      <span className="meter__label" title={label}>
        {label}
      </span>
      <span className="meter__track">
        <span className="meter__fill" style={{ width: `${pct}%` }} />
      </span>
      <span className="meter__value">
        {used} / {max}
        {ratio > 1 && <span className="meter__flag"> ⚠ dépassement</span>}
      </span>
    </Tag>
  );
}

// ---------- simple data table (the non-visual view) ----------

export function DataTable({ columns, rows }: { columns: string[]; rows: (string | number)[][] }) {
  return (
    <div className="table-wrap">
      <table className="table table--compact">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j} className={typeof c === 'number' ? 'num' : ''}>
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
