const DAY_MS = 86_400_000;

export function errorRate(errors, requests) {
  return requests === 0 ? null : (errors / requests) * 100;
}

export function summarize(rows) {
  let requests = 0;
  let errors = 0;
  let costCents = 0;
  let costRows = 0;
  for (const row of rows) {
    requests += row.requests;
    errors += row.errors;
    if (row.cost_usd !== null) {
      costCents += Math.round(row.cost_usd * 100);
      costRows++;
    }
  }
  return { requests, errors, rate: errorRate(errors, requests),
    cost: costRows ? costCents / 100 : null, costRows };
}

export function dailyRates(rows, dateRange) {
  if (!dateRange) return [];
  const byDate = new Map();
  for (const row of rows) {
    const totals = byDate.get(row.date) ?? { requests: 0, errors: 0 };
    totals.requests += row.requests;
    totals.errors += row.errors;
    byDate.set(row.date, totals);
  }

  const points = [];
  for (let day = Date.parse(dateRange.start); day <= Date.parse(dateRange.end); day += DAY_MS) {
    const date = new Date(day).toISOString().slice(0, 10);
    const totals = byDate.get(date);
    points.push({ date, rate: totals ? errorRate(totals.errors, totals.requests) : null });
  }
  return points;
}

export function performanceAlerts(rows, services, dateRange) {
  if (!dateRange) return [];
  // Compare the latest five dataset days with the preceding five calendar days.
  const end = Date.parse(dateRange.end);
  const recentStart = new Date(end - 4 * DAY_MS).toISOString().slice(0, 10);
  const priorStart = new Date(end - 9 * DAY_MS).toISOString().slice(0, 10);
  return services.flatMap((service) => {
    const serviceRows = rows.filter((row) => row.service === service && row.date >= priorStart);
    const recent = serviceRows.filter((row) => row.date >= recentStart);
    const prior = serviceRows.filter((row) => row.date < recentStart);
    if (new Set(recent.map((row) => row.date)).size < 5 ||
        new Set(prior.map((row) => row.date)).size < 5) return [];
    const current = summarize(recent).rate;
    const previous = summarize(prior).rate;
    if (current === null || previous === null || current < 2 * previous ||
        current - previous < 1) return [];
    return [{ service, current, previous }];
  });
}

