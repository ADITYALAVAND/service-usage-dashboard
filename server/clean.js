const identifier = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const validNumber = (value) => Number.isFinite(value) && value >= 0;

function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(value);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function cleanUsage(input) {
  if (!Array.isArray(input)) throw new TypeError('Expected an array of usage records.');

  const groups = new Map();
  const quality = { inputRows: input.length, invalidRows: 0, duplicates: 0,
    conflictingRowsExcluded: 0, unknownCost: 0, unknownLatency: 0 };

  for (const raw of input) {
    const { date, service, region, requests, errors, p95_ms, cost_usd } = raw ?? {};
    const name = typeof service === 'string' ? service.trim().toLowerCase() : '';
    if (!validDate(date) || !identifier.test(name) || typeof region !== 'string' ||
        !identifier.test(region) || !Number.isSafeInteger(requests) || requests < 0 ||
        !Number.isSafeInteger(errors) || errors < 0 || errors > requests) {
      quality.invalidRows++;
      continue;
    }

    const row = { date, service: name, region, requests, errors,
      p95_ms: validNumber(p95_ms) ? p95_ms : null,
      cost_usd: validNumber(cost_usd) ? cost_usd : null };
    const key = [date, name, region].join('|');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ row, canonical: service === name });
  }

  const rows = [];
  for (const group of groups.values()) {
    const candidates = new Map();
    for (const candidate of group) {
      const signature = JSON.stringify(candidate.row);
      const existing = candidates.get(signature);
      if (existing) {
        quality.duplicates++;
        existing.canonical ||= candidate.canonical;
      } else {
        candidates.set(signature, candidate);
      }
    }
    const distinct = [...candidates.values()];
    const canonical = distinct.filter((candidate) => candidate.canonical);
    // For conflicting measurements, use a uniquely canonical service label.
    const winner = distinct.length === 1 ? distinct[0] : canonical.length === 1 ? canonical[0] : null;
    quality.conflictingRowsExcluded += distinct.length - Number(Boolean(winner));
    if (winner) rows.push(winner.row);
  }

  rows.sort((a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service) ||
    a.region.localeCompare(b.region));
  quality.unknownCost = rows.filter((row) => row.cost_usd === null).length;
  quality.unknownLatency = rows.filter((row) => row.p95_ms === null).length;

  return {
    rows,
    services: [...new Set(rows.map((row) => row.service))].sort(),
    dateRange: rows.length ? { start: rows[0].date, end: rows.at(-1).date } : null,
    quality,
  };
}

