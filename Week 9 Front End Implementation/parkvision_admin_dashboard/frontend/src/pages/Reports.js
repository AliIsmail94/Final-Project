import React, { useState } from 'react';
import { Bar, BarChart, Cell, LabelList, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { useData } from '../context/DataContext';
import { addDays, formatShortDate, fromInputDate, sameDay, startOfDay, toInputDate, weekdayName } from '../utils/format';

const COLORS = { graphite: '#2B2F36', sky: '#38BDF8', error: '#C0392B' };

// First and last day of the chosen period.
function periodRange(period, from, to) {
  const today = startOfDay(new Date());
  if (period === 'week') {
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return [monday, addDays(monday, 6)];
  }
  if (period === 'month') {
    return [new Date(today.getFullYear(), today.getMonth(), 1), new Date(today.getFullYear(), today.getMonth() + 1, 0)];
  }
  const a = fromInputDate(from);
  const b = fromInputDate(to);
  return a <= b ? [a, b] : [b, a];
}

// Screen 14 · Numbers that show whether the system meets its goals.
const Reports = () => {
  const { gateEvents, inSelectedLocation } = useData();
  const [period, setPeriod] = useState('week');
  const [from, setFrom] = useState(toInputDate(addDays(new Date(), -6)));
  const [to, setTo] = useState(toInputDate(new Date()));

  const [start, end] = periodRange(period, from, to);
  const events = gateEvents.filter(
    (e) => inSelectedLocation(e.lotId) && e.time >= start && e.time < addDays(end, 1) && e.decision !== 'review'
  );
  const opened = events.filter((e) => e.decision === 'opened'); // entry and exit gate
  const entries = opened.filter((e) => e.gate === 'entry'); // cars coming in
  const auto = opened.filter((e) => e.openedBy === 'auto').length;
  const byAdmin = opened.filter((e) => e.openedBy === 'admin').length;
  const denied = events.length - opened.length;
  const manualReviews = events.filter((e) => e.confidence < 80).length;

  const timed = opened.filter((e) => e.openSeconds != null);
  const avgOpen = timed.length ? timed.reduce((s, e) => s + e.openSeconds, 0) / timed.length : null;

  // A read is correct when the plate read matches the real plate.
  const checked = events.filter((e) => e.plate);
  const correct = checked.filter((e) => e.plate === e.plateRead).length;
  const accuracy = checked.length ? Math.round((correct / checked.length) * 100) : null;

  const days = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  const perDay = days.map((d) => ({
    label: period === 'week' ? weekdayName(d) : formatShortDate(d),
    entries: entries.filter((e) => sameDay(e.time, d)).length,
  }));
  const busiest = Math.max(0, ...perDay.map((d) => d.entries));

  const pct = (n) => (events.length ? Math.round((n / events.length) * 100) : 0);
  const decisions = [
    { name: 'Opened automatically', value: auto, color: COLORS.graphite },
    { name: 'Opened after admin review', value: byAdmin, color: COLORS.sky },
    { name: 'Denied', value: denied, color: COLORS.error },
  ];

  const rangeText = `${formatShortDate(start)} – ${formatShortDate(end)}`;

  return (
    <div className="page reports">
      <div className="toolbar">
        <div className="segmented">
          <button className={period === 'week' ? 'pill active' : 'pill'} onClick={() => setPeriod('week')}>
            This week
          </button>
          <button className={period === 'month' ? 'pill active' : 'pill'} onClick={() => setPeriod('month')}>
            This month
          </button>
          <button className={period === 'custom' ? 'pill active' : 'pill'} onClick={() => setPeriod('custom')}>
            <CalendarTodayOutlined fontSize="inherit" /> Custom range
          </button>
        </div>
        {period === 'custom' && (
          <div className="range">
            <input type="date" className="input input-sm" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="From" />
            <span className="muted">to</span>
            <input type="date" className="input input-sm" value={to} onChange={(e) => e.target.value && setTo(e.target.value)} aria-label="To" />
          </div>
        )}
        <button className="btn btn-secondary btn-sm toolbar-end no-print" onClick={() => window.print()}>
          <FileDownloadOutlined fontSize="small" /> Download report (PDF)
        </button>
      </div>

      <section className="stats">
        <div className="stat">
          <span className="stat-label">Entries</span>
          <span className="stat-value">{entries.length}</span>
          <span className="stat-note">{rangeText}</span>
        </div>
        <div className="stat">
          <span className="stat-label">Avg. arrival to open gate</span>
          <span className="stat-value">{avgOpen == null ? '—' : `${avgOpen.toFixed(1)} s`}</span>
          <span className="stat-note">Target: under 10 s</span>
        </div>
        <div className="stat">
          <span className="stat-label">Plate read accuracy</span>
          <span className={`stat-value ${accuracy != null && accuracy < 90 ? 'text-error' : ''}`}>
            {accuracy == null ? '—' : `${accuracy}%`}
          </span>
          <span className="stat-note">Target: over 90%</span>
        </div>
        <div className="stat">
          <span className="stat-label">Manual reviews</span>
          <span className="stat-value">{manualReviews}</span>
          <span className="stat-note">{pct(manualReviews)}% of gate events</span>
        </div>
      </section>

      <div className="reports-grid">
        <section className="card card-pad">
          <h2>Entries per day</h2>
          <div className="chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={perDay} margin={{ top: 24, right: 8, left: 8, bottom: 0 }}>
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6B7280' }} interval="preserveStartEnd" />
                <Tooltip cursor={{ fill: '#F3F4F6' }} formatter={(v) => [v, 'Entries']} />
                <Bar dataKey="entries" radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
                  {perDay.length <= 14 && <LabelList dataKey="entries" position="top" style={{ fontSize: 12, fill: '#1C1F24' }} />}
                  {perDay.map((d, i) => (
                    <Cell key={i} fill={busiest > 0 && d.entries === busiest ? COLORS.sky : COLORS.graphite} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card card-pad">
          <h2 className="center">Gate decisions</h2>
          {events.length === 0 ? (
            <p className="muted small center">No gate events in this period.</p>
          ) : (
            <>
              <div className="donut">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={decisions} dataKey="value" innerRadius="66%" outerRadius="100%" startAngle={90} endAngle={-270} stroke="none" isAnimationActive={false}>
                      {decisions.map((d) => (
                        <Cell key={d.name} fill={d.color} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="donut-center">
                  <strong>{pct(auto)}%</strong>
                  <span>automatic</span>
                </div>
              </div>
              <ul className="legend">
                {decisions.map((d) => (
                  <li key={d.name}>
                    <span className="legend-swatch" style={{ background: d.color }} />
                    <span>{d.name}</span>
                    <strong>{pct(d.value)}%</strong>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default Reports;
