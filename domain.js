export const stages = ["Investigating", "Identified", "Monitoring", "Resolved"];
export const priorities = ["P1", "P2", "P3"];
export function allowed(status) {
  if (status === "Resolved") return [];
  return stages.filter((s, i) => i <= stages.indexOf(status) + 1);
}
export function handoff(i) {
  return [
    `[${i.priority}] ${i.title} · ${i.service}`,
    `${i.status} | Owner: ${i.owner}`,
    ...i.events.map(
      (e) =>
        `${new Date(e.at).toISOString()} · ${e.status} (${e.owner}) — ${e.note}`,
    ),
  ].join("\n");
}

// Group changes at the same instant before drawing the next step.
export function activity(items, start, now) {
  const delta = new Map();
  let active = 0;
  for (const item of items) {
    for (const [time, change] of [
      [Date.parse(item.createdAt), 1],
      [Date.parse(item.resolvedAt), -1],
    ]) {
      if (time <= start) active += change;
      else if (time <= now) delta.set(time, (delta.get(time) || 0) + change);
    }
  }
  const changes = [...delta.keys()].sort((a, b) => a - b);
  const counts = [active];
  for (const t of changes) {
    active += delta.get(t);
    counts.push(active);
  }
  return { changes, counts };
}

export function needsUpdate(item, now) {
  return !item.resolvedAt && now - Date.parse(item.events.at(-1).at) >= 3600000;
}

export function shiftReport(items, now) {
  const open = items
    .filter((i) => !i.resolvedAt)
    .sort(
      (a, b) =>
        a.priority.localeCompare(b.priority) ||
        Date.parse(a.events.at(-1).at) - Date.parse(b.events.at(-1).at),
    );
  const closed = items
    .filter(
      (i) =>
        Date.parse(i.resolvedAt) > now - 86400000 &&
        Date.parse(i.resolvedAt) <= now,
    )
    .sort((a, b) => Date.parse(b.resolvedAt) - Date.parse(a.resolvedAt));
  const describe = (i) => {
    const latest = i.events.at(-1);
    return [
      `[${i.priority}] ${i.title} · ${i.service}`,
      `${i.status} · ${i.owner}${needsUpdate(i, now) ? " · Update due" : ""}`,
      "Impact: " + i.events[0].note,
      i.events.length > 1 ? "Latest: " + latest.note : null,
      "Last update: " + new Date(latest.at).toISOString(),
    ]
      .filter(Boolean)
      .join("\n");
  };
  return [
    "Relay shift report · " + new Date(now).toISOString(),
    "Open (" + open.length + ")",
    ...open.map(describe),
    "Resolved in the past 24 hours (" + closed.length + ")",
    ...closed.map(describe),
  ].join("\n\n");
}
