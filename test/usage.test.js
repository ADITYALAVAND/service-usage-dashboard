import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanUsage } from '../server/clean.js';
import { dailyRates, errorRate, performanceAlerts, summarize } from '../src/metrics.js';

const raw = JSON.parse(readFileSync(new URL('../data/service-usage.json', import.meta.url), 'utf8'));

test('cleans the supplied records and rejects invalid dates, counts and unresolved collisions', () => {
  const { rows, services, quality } = cleanUsage(raw);
  assert.equal(rows.length, 239);
  assert.equal(services.length, 8);
  assert.deepEqual(quality, { inputRows: 241, invalidRows: 0, duplicates: 1,
    conflictingRowsExcluded: 1, unknownCost: 1, unknownLatency: 2 });
  assert.equal(rows.find((row) => row.service === 'payments-api' && row.date === '2026-10-19').requests, 95398);
  assert.equal(rows.find((row) => row.service === 'search' && row.date === '2026-10-09').cost_usd, null);
  assert.ok(!rows.some((row) => row.service === 'web-gateway' && row.date === '2026-10-19'));

  const valid = raw[0];
  const result = cleanUsage([
    { ...valid, date: '2026-02-30' },
    { ...valid, errors: valid.requests + 1 },
    valid,
    { ...valid, requests: valid.requests + 1 },
  ]);
  assert.deepEqual(result.rows, []);
  assert.equal(result.quality.invalidRows, 2);
  assert.equal(result.quality.conflictingRowsExcluded, 2);
});

test('computes weighted KPIs and daily gaps and identifies the search regression', () => {
  const { rows, services, dateRange } = cleanUsage(raw);
  const totals = summarize(rows);
  assert.equal(totals.requests, 44229319);
  assert.equal(totals.errors, 167518);
  assert.equal(totals.rate.toFixed(3), '0.379');
  assert.equal(totals.cost, 16713.25);
  assert.equal(totals.costRows, 238);
  assert.equal(errorRate(0, 0), null);
  assert.equal(summarize([]).cost, null);
  const gateway = dailyRates(rows.filter((row) => row.service === 'web-gateway'), dateRange);
  assert.equal(gateway.find((point) => point.date === '2026-10-19').rate, null);
  const alerts = performanceAlerts(rows, services, dateRange);
  assert.deepEqual(alerts.map((alert) => alert.service), ['search']);
  assert.ok(alerts[0].current >= 2 * alerts[0].previous);
});

