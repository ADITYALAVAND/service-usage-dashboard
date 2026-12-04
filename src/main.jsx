import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity, CalendarDays, ChevronDown, CircleAlert, Database, Filter, Inbox,
  LoaderCircle, RefreshCw, ShieldCheck, TrendingUp, Wallet, Zap,
} from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { dailyRates, performanceAlerts, summarize } from './metrics.js';
import './styles.css';

const whole = new Intl.NumberFormat('en-US');
const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const short = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const full = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' });
const shortDate = (date) => short.format(new Date(date));
const percent = (rate) => rate === null ? 'Unavailable' : rate.toFixed(3) + '%';

function formatRange({ start, end }) {
  const startLabel = start.slice(0, 4) === end.slice(0, 4) ? shortDate(start) : full.format(new Date(start));
  return startLabel + ' – ' + full.format(new Date(end));
}

function Kpi({ label, value, detail, icon: Icon, tone }) {
  return (
    <div className="panel kpi">
      <div className="flex items-center gap-3">
        <span className={'icon-tile ' + tone}><Icon size={19} aria-hidden="true" /></span>
        <dt>{label}</dt>
      </div>
      <dd className="kpi-value">{value}</dd>
      <dd className="muted text-sm">{detail}</dd>
    </div>
  );
}

function RateTooltip({ active, payload, label }) {
  const rate = payload?.[0]?.value;
  if (!active || !label || rate == null) return null;
  return (
    <div className="chart-tooltip">
      <p className="muted">{full.format(new Date(label))}</p>
      <p className="mt-1 flex items-center justify-between gap-5">
        <span>Error rate</span><strong>{percent(rate)}</strong>
      </p>
    </div>
  );
}

function RateChart({ points, scope }) {
  const hasRates = points.some((point) => point.rate !== null);
  return (
    <section className="panel chart-panel" aria-labelledby="chart-title">
      <header className="chart-header">
        <div>
          <h2 id="chart-title">Daily error rate</h2>
          <p className="muted mt-1 text-sm">Failed requests as a share of daily traffic.</p>
        </div>
        <span className="chart-key"><span aria-hidden="true" />{scope}</span>
      </header>
      {hasRates ? (
        <>
          <div className="chart-canvas">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={points} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
                <CartesianGrid vertical={false} stroke="#e8ebf2" strokeDasharray="4 4" />
                <XAxis dataKey="date" tickFormatter={shortDate} minTickGap={28} tickLine={false}
                  axisLine={false} tickMargin={11} tick={{ fill: '#566278', fontSize: 12 }} />
                <YAxis tickFormatter={(rate) => rate + '%'} width={48} domain={[0, 'auto']}
                  tickCount={5} tickLine={false} axisLine={false}
                  tick={{ fill: '#566278', fontSize: 12 }} />
                <Tooltip content={<RateTooltip />} cursor={{ stroke: '#a5b4fc', strokeDasharray: '4 4' }} />
                <Area dataKey="rate" name="Error rate" stroke="#4f46d8" strokeWidth={2.5}
                  fill="#eef0ff" fillOpacity={1} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }}
                  connectNulls={false} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <details className="chart-details">
            <summary><ChevronDown size={16} aria-hidden="true" />View daily values</summary>
            <table className="mt-3 w-full text-left tabular-nums">
              <thead><tr><th scope="col">Date</th><th scope="col">Error rate</th></tr></thead>
              <tbody>
                {points.map(({ date, rate }) => (
                  <tr key={date}><td>{full.format(new Date(date))}</td><td>{percent(rate)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      ) : <p className="muted mt-6">There is no daily error rate available for this selection.</p>}
    </section>
  );
}

function Alerts({ alerts }) {
  if (!alerts.length) return null;
  return (
    <section className="panel alert-panel" aria-labelledby="alert-title">
      <div className="flex items-center gap-3">
        <span className="icon-tile amber"><TrendingUp size={19} aria-hidden="true" /></span>
        <h2 id="alert-title">Error rate increased</h2>
      </div>
      <ul className="alert-list">
        {alerts.map(({ service, current, previous }) => (
          <li key={service}>
            <p className="alert-service">{service}</p>
            <dl className="alert-values">
              <div><dt>Previous 5 days</dt><dd>{percent(previous)}</dd></div>
              <div><dt>Latest 5 days</dt><dd>{percent(current)}</dd></div>
            </dl>
          </li>
        ))}
      </ul>
      <p className="alert-note">Measured within this historical snapshot.</p>
    </section>
  );
}

function DataQuality({ quality, usable, service }) {
  const items = [
    ['Duplicate rows excluded', quality.duplicates],
    ['Conflicting rows excluded', quality.conflictingRowsExcluded],
    ['Invalid rows excluded', quality.invalidRows],
    ['Usable rows missing cost', quality.unknownCost],
    ['Usable rows missing latency', quality.unknownLatency],
  ];
  return (
    <section className="panel quality-panel" aria-labelledby="quality-title">
      <div className="flex items-center gap-3">
        <span className="icon-tile slate"><ShieldCheck size={19} aria-hidden="true" /></span>
        <div>
          <h2 id="quality-title">Data quality</h2>
          <p className="muted text-sm">{whole.format(usable)} of {whole.format(quality.inputRows)} source rows retained</p>
        </div>
      </div>
      <dl className="quality-list">
        {items.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{whole.format(value)}</dd></div>
        ))}
      </dl>
      {service === 'web-gateway' && (
        <p className="quality-note">Oct 19 has no verified web-gateway record.</p>
      )}
    </section>
  );
}

function Notice({ icon: Icon, title, children, role = 'status' }) {
  return (
    <div className="panel notice" role={role}>
      <span className="icon-tile indigo"><Icon size={22} aria-hidden="true" /></span>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function Dashboard({ data }) {
  const [service, setService] = useState('');
  const { rows, services, dateRange, quality } = data;
  const selection = service ? rows.filter((row) => row.service === service) : rows;
  const kpis = summarize(selection);
  const alerts = performanceAlerts(rows, service ? [service] : services, dateRange);

  return (
    <>
      <div className="overview">
        <div>
          <h1>Service overview</h1>
          <div className="snapshot-meta">
            <span className="snapshot-badge"><Database size={13} aria-hidden="true" />Historical snapshot</span>
            {dateRange && <span className="date-range"><CalendarDays size={15} aria-hidden="true" />{formatRange(dateRange)}</span>}
          </div>
        </div>
        <label className="service-control">
          <span>Service</span>
          <span className="select-wrap">
            <Filter className="select-icon" size={16} aria-hidden="true" />
            <select value={service} onChange={(event) => setService(event.target.value)}>
              <option value="">All services</option>
              {services.map((name) => <option key={name}>{name}</option>)}
            </select>
            <ChevronDown className="select-chevron" size={16} aria-hidden="true" />
          </span>
        </label>
      </div>
      {selection.length === 0 ? (
        <Notice icon={Inbox} title="No usage records">
          <p className="muted">No usable records are available for this selection.</p>
        </Notice>
      ) : (
        <>
          <dl className="kpi-grid">
            <Kpi label="Requests" value={whole.format(kpis.requests)}
              detail={whole.format(selection.length) + ' service-day records'} icon={Zap} tone="indigo" />
            <Kpi label="Error rate" value={percent(kpis.rate)}
              detail={whole.format(kpis.errors) + ' failed requests'} icon={Activity} tone="rose" />
            <Kpi label="Recorded cost" value={kpis.cost === null ? 'Unavailable' : usd.format(kpis.cost)}
              detail={kpis.costRows + ' of ' + selection.length + ' records with known cost'} icon={Wallet} tone="emerald" />
          </dl>
          <div className="analysis-grid">
            <RateChart points={dailyRates(selection, dateRange)} scope={service || 'All services'} />
            <div className="side-panels">
              <Alerts alerts={alerts} />
              <DataQuality quality={quality} usable={rows.length} service={service} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function App() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    async function loadUsage() {
      try {
        const response = await fetch('/api/usage', { signal: controller.signal });
        if (!response.ok) throw new Error('Usage request failed');
        const data = await response.json();
        if (!controller.signal.aborted) setResult({ status: 'ready', data });
      } catch {
        if (!controller.signal.aborted) setResult({ status: 'error' });
      }
    }
    loadUsage();
    return () => controller.abort();
  }, [attempt]);

  return (
    <>
      <header className="product-header">
        <div className="shell brand">
          <span className="brand-icon"><Activity size={22} aria-hidden="true" /></span>
          <div>
            <p className="brand-name">ServicePulse</p>
            <p className="brand-subtitle">Operations Intelligence Dashboard</p>
          </div>
        </div>
      </header>
      <main className="shell workspace">
        {result.status === 'loading' && (
          <Notice icon={LoaderCircle} title="Loading service usage">
            <p className="muted">Fetching the historical snapshot.</p>
          </Notice>
        )}
        {result.status === 'error' && (
          <Notice icon={CircleAlert} title="Service usage could not be loaded" role="alert">
            <p className="muted">Retry the request to load the snapshot.</p>
            <button className="retry-button" onClick={() => {
              setResult({ status: 'loading' });
              setAttempt((value) => value + 1);
            }}><RefreshCw size={15} aria-hidden="true" />Retry</button>
          </Notice>
        )}
        {result.status === 'ready' && <Dashboard data={result.data} />}
      </main>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);

