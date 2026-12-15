import { activity, needsUpdate } from "../domain.js";
import React from "react";
import { Activity } from "lucide-react";
export default function Signal({ items, now, due, toggle }) {
  const [cursor, setCursor] = React.useState(null);
  const dueCount = items.filter((i) => needsUpdate(i, now)).length;

  const hour = 3600000;
  const start = now - 24 * hour;
  const { changes, counts } = activity(items, start, now);
  const peak = Math.max(1, ...counts);
  const y = (n) => 94 - (80 * n) / peak;
  const path =
    "M0 " +
    y(counts[0]) +
    changes
      .map(
        (t, k) =>
          " H" + ((t - start) * 800) / (24 * hour) + " V" + y(counts[k + 1]),
      )
      .join("") +
    " H800";
  const open = counts.at(-1);
  const time = start + (cursor ?? 1440) * 60000;
  const count = counts[changes.filter((t) => t <= time).length];
  const label =
    new Date(time).toTimeString().slice(0, 5) + " · " + count + " active";
  return (
    <section className="signal">
      <div className="summary">
        <small>
          <Activity />
          ACTIVE INCIDENTS
        </small>
        <div className="number">{open}</div>
        <span>
          <i />
          {
            items.filter((i) => !i.resolvedAt && i.priority === "P1").length
          }{" "}
          critical
        </span>{" "}
        <em> / </em>{" "}
        {items.filter((i) => Date.parse(i.resolvedAt) > start).length} resolved
        in 24h
        <div>
          <button
            className="dueFilter"
            aria-pressed={due}
            onClick={toggle}
            title="Show active incidents with no updates for at least one hour"
          >
            {due ? "Clear filter ×" : dueCount + " awaiting update →"}
          </button>
        </div>
      </div>
      <div className="chart">
        <div className="line">
          <small>CONCURRENT INCIDENTS</small>
          <small>PEAK {Math.max(...counts)} · LAST 24H</small>
        </div>
        <div className="trace">
          <svg
            role="img"
            aria-label={`Active incidents in the past day, peak ${Math.max(...counts)}, now ${open}`}
            viewBox="0 0 800 105"
            preserveAspectRatio="none"
          >
            <defs>
              <pattern
                id="hatch"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
              >
                <path d="M0 6L6 0" stroke="#bcfd68" opacity=".23" />
              </pattern>
            </defs>
            {[14, 54, 94].map((h) => (
              <path
                key={h}
                d={"M0 " + h + "H800"}
                stroke="#44504e"
                strokeDasharray="3 5"
              />
            ))}
            <path d={path + " V95 H0Z"} fill="url(#hatch)" />
            <path
              d={path}
              fill="none"
              stroke="#bdfa79"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx="800"
              cy={y(open)}
              r="5"
              fill="#c0ff79"
              stroke="#baff7944"
              strokeWidth="9"
            />
          </svg>
          <input
            type="range"
            aria-label="Explore incident history"
            min="0"
            max="1440"
            value={cursor ?? 1440}
            aria-valuetext={label}
            onChange={(e) => setCursor(+e.target.value)}
            onPointerMove={(e) => {
              if (e.pointerType === "mouse") {
                const r = e.currentTarget.getBoundingClientRect();
                setCursor(
                  Math.max(
                    0,
                    Math.min(
                      1440,
                      Math.round((1440 * (e.clientX - r.left)) / r.width),
                    ),
                  ),
                );
              }
            }}
            onPointerLeave={() => setCursor(null)}
            onBlur={() => setCursor(null)}
            onFocus={() => setCursor(1440)}
          />
          {cursor !== null && (
            <>
              <div className="marker" style={{ left: cursor / 14.4 + "%" }} />
              <output
                style={{
                  left: "clamp(62px," + cursor / 14.4 + "%,100% - 62px)",
                }}
              >
                {label}
              </output>
            </>
          )}
        </div>
        <div className="line">
          {[24, 18, 12, 6, 0].map((n) => (
            <small key={n}>
              {n ? new Date(now - n * hour).toTimeString().slice(0, 5) : "Now"}
            </small>
          ))}
        </div>
      </div>
    </section>
  );
}
