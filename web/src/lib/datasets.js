export const tableNames = [
  "Machines",
  "Readings",
  "Errors",
  "Replacements",
  "Failures",
];
export const sensors = ["Voltage", "Rotation", "Pressure", "Vibration"];
export const pageSize = 10;
export const firstDate = "2014-06-01";
export const firstReading = 6;
export const caseDate = "2015-04-19";
const epoch = Date.UTC(2015, 0, 1);
const dayLength = 86400000;
const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

// Preserve the simulation's wall clock even on browsers in a different time zone.
export const dayIndex = (value) => (Date.parse(value) - epoch) / dayLength;
export const dayText = (day) =>
  new Date(epoch + day * dayLength).toISOString().slice(0, 10);
export const shortDate = (day) => dateLabel.format(epoch + day * dayLength);
export const timeText = (hour) =>
  new Date(epoch + hour * 3600000).toISOString().slice(0, 16).replace("T", " ");
export const numberText = (value) => value.toLocaleString("en-US");
export const codeText = (table, code) =>
  (table === 2 ? "Error " : "Component ") + code;

export function indexDataset(overview, caseHistory) {
  const { machines, events, days } = overview;
  const ids = machines.map((_, i) => i).slice(1);
  const lastDate = caseHistory ? caseDate : "2016-01-01";
  const lastDay = dayIndex(lastDate);
  const lastHour = lastDay * 24 + 6;
  const totals = [
    ids.length,
    ids.length * (lastHour - firstReading + 1),
    0,
    0,
    0,
  ];
  const counts = machines.map(() => [0, 0, 0]);
  const history = events;
  const matches = new Set();
  for (const [hour, id, kind, code] of history) {
    totals[kind]++;
    counts[id][kind - 2]++;
    if (kind !== 2) matches.add([hour, id, kind, code].join("|"));
  }

  function crossCheck([hour, id, kind, code]) {
    if (kind === 2) return "Model " + machines[id][0];
    const replacement = kind === 3;
    const paired = matches.has([hour, id, replacement ? 4 : 3, code].join("|"));
    if (replacement) return paired ? "Also failed" : "No matching failure";
    return paired ? "Also replaced" : "No matching replacement";
  }

  function daily(id, day) {
    return days[id - 1][day];
  }

  return {
    machines,
    ids,
    lastDate,
    lastDay,
    lastHour,
    totals,
    counts,
    history,
    crossCheck,
    daily,
  };
}

export function sortedRows(rows, sort, direction) {
  return rows.sort((left, right) => {
    const diff =
      typeof left[sort] === "number"
        ? left[sort] - right[sort]
        : left[sort].localeCompare(right[sort]);
    return diff * direction || left[0] - right[0];
  });
}

// Page in the source's machine-major order without allocating 876,100 rows.
export function readingWindow(dataset, fleet, firstDay, lastDay, hourly) {
  const first = hourly
    ? Math.max(firstReading, firstDay * 24)
    : Math.max(0, firstDay);
  const last = hourly
    ? Math.min(dataset.lastHour, lastDay * 24 + 23)
    : Math.min(dataset.lastDay, lastDay);
  const length = Math.max(0, last - first + 1);
  const count = length * fleet.length;
  function page(start, direction) {
    const rows = [];
    for (let i = start; i < Math.min(start + pageSize, count); i++) {
      const index = direction === 1 ? i : count - 1 - i;
      rows.push([first + (index % length), fleet[Math.floor(index / length)]]);
    }
    return rows;
  }
  return { count, page };
}

export function hourlyReader(caseHistory) {
  // Cache the pending request too, as each page often needs ten hours of one file.
  const cache = new Map();
  async function load(id) {
    const response = await fetch(
      "/api/hourly/" + id + (caseHistory ? "?history=1" : ""),
    );
    if (!response.ok) throw new Error("Hourly readings unavailable");
    const lines = (await response.text()).trim().split(/\r?\n/);
    if (lines.length !== (caseHistory ? dayIndex(caseDate) * 24 + 1 : 8761))
      throw new Error("Incomplete hourly readings");
    return lines;
  }
  return (rows) =>
    Promise.all(
      rows.map(async ([hour, id]) => {
        if (!cache.has(id)) {
          cache.set(
            id,
            load(id).catch((error) => {
              cache.delete(id);
              throw error;
            }),
          );
          if (cache.size > 10) cache.delete(cache.keys().next().value);
        }
        const lines = await cache.get(id);
        const values = lines[hour - firstReading].split(",");
        if (
          values.length !== sensors.length ||
          values.some((value) => !value || !Number.isFinite(Number(value)))
        ) {
          throw new Error("Invalid hourly reading");
        }
        return [timeText(hour), id, ...values];
      }),
    );
}
