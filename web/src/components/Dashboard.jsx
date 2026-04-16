import { useState, useEffect } from 'react';
import { useDashboard } from '../hooks/useDashboard.js';
import MetricCard, { CardSkeleton } from './dashboard/MetricCard.jsx';
import Sparkline from './dashboard/Sparkline.jsx';
import DonutChart from './dashboard/DonutChart.jsx';
import BarChart from './dashboard/BarChart.jsx';
import DelinquencyTable from './dashboard/DelinquencyTable.jsx';

const GOALS = { jetas: 981, clients: 3924, wealthClub: 589, interestIncomeYTD: 129504 };

// Months elapsed this calendar year (for pace calculations)
function monthsElapsed() {
  return new Date().getMonth(); // 0-indexed: March = 2
}

function fmtPct(n) {
  if (n == null) return '—%';
  return n.toFixed(1) + '%';
}

function fmtDollar(n) {
  if (n == null) return '$—';
  return '$' + Math.round(n).toLocaleString();
}

// Compute one-line interpretation for goal-based metrics
function goalInterpretation(current, goal, label = 'units') {
  const mo = monthsElapsed();
  if (!mo || !current || !goal) return null;
  const monthlyRate = current / mo;
  const projected = monthlyRate * 12;
  const projPct = Math.round((projected / goal) * 100);
  if (projPct >= 95) {
    const monthsToGoal = Math.ceil((goal - current) / monthlyRate);
    const month = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Math.min(11, new Date().getMonth() + monthsToGoal - 1)];
    return `On pace — projected to hit goal by ${month}`;
  }
  const needed = Math.ceil((goal - current) / Math.max(1, 12 - mo));
  return `Behind pace — needs ${needed.toLocaleString()} more/${label} to stay on track`;
}

// ── Zone 1: Brief ──────────────────────────────────────────────────────────
function BriefZone({ brief, briefLoading }) {
  const now = new Date();
  // Week of: most recent Monday
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  const weekLabel = monday.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });

  const statusPill = (status, label) => {
    const map = {
      green: { color: '#30D158', bg: '#30D15818', icon: '🟢' },
      yellow: { color: '#FF9F0A', bg: '#FF9F0A18', icon: '🟡' },
      red: { color: '#FF453A', bg: '#FF453A18', icon: '🔴' },
    };
    const s = map[status] ?? map['green'];
    return (
      <span
        key={label}
        className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full"
        style={{ background: s.bg, color: s.color, border: `1px solid ${s.color}22` }}
      >
        {s.icon} {label}
      </span>
    );
  };

  return (
    <div
      className="rounded-2xl px-7 py-6 mb-6"
      style={{ background: '#13131A', border: '1px solid #FFFFFF10' }}
    >
      <p className="text-xs font-semibold uppercase tracking-widest mb-3" style={{ color: '#86868B' }}>
        Week of {weekLabel} — here's what matters
      </p>

      {briefLoading && (
        <div className="flex flex-col gap-2">
          <div className="animate-pulse h-4 rounded" style={{ background: '#FFFFFF08', width: '85%' }} />
          <div className="animate-pulse h-4 rounded" style={{ background: '#FFFFFF08', width: '72%' }} />
          <div className="animate-pulse h-4 rounded" style={{ background: '#FFFFFF08', width: '68%' }} />
        </div>
      )}

      {!briefLoading && brief && (
        <div className="brief-animate">
          {brief.fallback ? (
            <p className="text-sm" style={{ color: '#86868B' }}>Dashboard loaded — review metrics below.</p>
          ) : (
            <div className="flex flex-col gap-2 mb-4">
              {brief.portfolio && (
                <p className="text-sm leading-relaxed" style={{ color: '#F5F5F7' }}>
                  <span style={{ color: '#86868B', marginRight: 6 }}>Portfolio</span>{brief.portfolio}
                </p>
              )}
              {brief.growth && (
                <p className="text-sm leading-relaxed" style={{ color: '#F5F5F7' }}>
                  <span style={{ color: '#86868B', marginRight: 6 }}>Growth</span>{brief.growth}
                </p>
              )}
              {brief.action && (
                <p className="text-sm leading-relaxed" style={{ color: '#F5F5F7' }}>
                  <span style={{ color: '#86868B', marginRight: 6 }}>Action</span>{brief.action}
                </p>
              )}
            </div>
          )}

          {!brief.fallback && (
            <div className="flex flex-wrap gap-2 mt-3">
              {statusPill(brief.portfolioStatus, 'Portfolio')}
              {statusPill(brief.growthStatus, 'Growth')}
              {statusPill(brief.fundraisingStatus, 'Fundraising')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Zone 4: Weekly Comparison Strip ───────────────────────────────────────
function WeeklyStrip({ data }) {
  if (!data) return null;

  const items = [
    { label: 'NEW CLIENTS', value: data.newClients, currency: false, reverseGood: false },
    { label: 'NEW JETAS', value: data.newJetas, currency: false, reverseGood: false },
    { label: 'NEW LEADS', value: data.newLeads, currency: false, reverseGood: false },
    { label: 'NEW NSFs', value: data.newNsfs, currency: false, reverseGood: true },
    { label: 'INTEREST INCOME', value: data.interestIncome, currency: true, reverseGood: false },
  ];

  return (
    <div
      className="rounded-2xl px-6 py-4 mb-3"
      style={{ background: '#13131A', border: '1px solid #FFFFFF10' }}
    >
      <p className="text-xs font-semibold uppercase tracking-widest mb-4" style={{ color: '#86868B' }}>
        This week vs last week
      </p>
      <div className="grid grid-cols-5 gap-4">
        {items.map(({ label, value, currency, reverseGood }) => {
          const { delta, thisWeek } = value;
          const isPositive = delta > 0;
          const isGood = reverseGood ? !isPositive : isPositive;
          const color = delta === 0 ? '#86868B' : isGood ? '#30D158' : '#FF453A';
          const arrow = delta > 0 ? '↑' : delta < 0 ? '↓' : '—';
          const fmtDelta = currency ? fmtDollar(Math.abs(delta)) : Math.abs(delta).toLocaleString();
          const fmtCurrent = currency ? fmtDollar(thisWeek) : thisWeek.toLocaleString();

          return (
            <div key={label} className="flex flex-col gap-1">
              <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: '#86868B', fontSize: 10 }}>
                {label}
              </p>
              <p className="text-2xl font-bold tabular-nums" style={{ color: '#F5F5F7' }}>{fmtCurrent}</p>
              <p className="text-sm font-medium" style={{ color }}>
                {arrow}{fmtDelta}
              </p>
              <p style={{ fontSize: 10, color: '#86868B' }}>this week vs last</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Section helpers ────────────────────────────────────────────────────────
function SectionLabel({ label }) {
  return (
    <div className="flex items-center gap-4 mb-3" style={{ marginTop: 28 }}>
      <span className="text-xs font-bold uppercase tracking-widest" style={{ color: '#86868B', letterSpacing: '0.12em' }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: '#FFFFFF08' }} />
    </div>
  );
}

function Grid({ children }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">{children}</div>
  );
}

function PARColor(pct, warn, danger) {
  if (pct >= danger) return '#FF453A';
  if (pct >= warn) return '#FF9F0A';
  return '#30D158';
}

// ── Main Dashboard ─────────────────────────────────────────────────────────
export default function Dashboard() {
  const { data, loading, error, refresh, lastRefreshed } = useDashboard();
  const [dateRange, setDateRange] = useState('all');
  const [spinning, setSpinning] = useState(false);
  const [brief, setBrief] = useState(null);
  const [briefLoading, setBriefLoading] = useState(false);

  // Fetch brief after data loads
  useEffect(() => {
    if (!data) return;
    setBriefLoading(true);
    setBrief(null);

    const controller = new AbortController();
    const fallbackTimer = setTimeout(() => {
      setBrief({ fallback: true });
      setBriefLoading(false);
    }, 5000);

    const payload = {
      par1Pct: data.par1.percent,
      par30Pct: data.par30.percent,
      par30Count: data.par30.count,
      jetasCurrent: data.totalJetas.current,
      jetasGoal: GOALS.jetas,
      jetasPct: Math.round((data.totalJetas.current / GOALS.jetas) * 100),
      clientsCurrent: data.totalClients.current,
      clientsGoal: GOALS.clients,
      clientsPct: Math.round((data.totalClients.current / GOALS.clients) * 100),
      wealthClubCurrent: data.wealthClub.current,
      wealthClubGoal: GOALS.wealthClub,
      interestYtd: data.interestIncome.ytd,
      interestGoal: GOALS.interestIncomeYTD,
      interestPct: data.interestIncome.percent,
      monthsElapsed: monthsElapsed(),
      nsfCount: data.nsfs.current,
      renewalGreenPct: data.renewalGreen.percent,
      jetasWaiting: data.jetasWaiting.current,
      jetasInTraining: data.jetasInTraining.current,
    };

    fetch('/api/dashboard/brief', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
      .then((r) => r.json())
      .then((b) => {
        clearTimeout(fallbackTimer);
        setBrief(b);
        setBriefLoading(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          clearTimeout(fallbackTimer);
          setBrief({ fallback: true });
          setBriefLoading(false);
        }
      });

    return () => {
      controller.abort();
      clearTimeout(fallbackTimer);
    };
  }, [data]);

  const handleRefresh = async () => {
    setSpinning(true);
    await refresh();
    setSpinning(false);
  };

  const timestamp = lastRefreshed
    ? lastRefreshed.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : null;

  const numCards = 16;
  const skeletons = Array.from({ length: numCards });

  return (
    <div className="flex-1 overflow-y-auto" style={{ background: '#0A0A0F', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <div className="max-w-[1440px] mx-auto px-6 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: '#F5F5F7' }}>L10 Leadership Dashboard</h2>
            {timestamp && <p className="text-xs mt-1" style={{ color: '#86868B' }}>Updated {timestamp}</p>}
          </div>
          <div className="flex items-center gap-3">
            {/* Date range */}
            <div className="flex items-center rounded-xl p-1 gap-1" style={{ background: '#13131A', border: '1px solid #FFFFFF10' }}>
              {[['all', 'All Time'], ['last12', 'Last 12 Mo'], ['thisYear', 'This Year']].map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setDateRange(id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
                  style={{ background: dateRange === id ? '#1B4F8A' : 'transparent', color: dateRange === id ? '#F5F5F7' : '#86868B' }}
                >
                  {label}
                </button>
              ))}
            </div>
            {/* Refresh */}
            <button
              onClick={handleRefresh}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium"
              style={{ background: '#13131A', border: '1px solid #FFFFFF10', color: loading ? '#86868B' : '#F5F5F7' }}
            >
              <span style={{ display: 'inline-block', animation: spinning || loading ? 'spin 0.8s linear infinite' : 'none' }}>↺</span>
              Refresh
            </button>
          </div>
        </div>

        {/* Error state */}
        {error && !data && (
          <div className="rounded-2xl p-6 mb-6 text-center" style={{ background: '#FF453A0D', border: '1px solid #FF453A30' }}>
            <p className="text-sm font-medium" style={{ color: '#FF453A' }}>Failed to load: {error}</p>
            <button onClick={handleRefresh} className="mt-3 text-xs px-4 py-2 rounded-xl font-medium" style={{ background: '#FF453A18', color: '#FF453A' }}>Retry</button>
          </div>
        )}

        {/* ── LOADING STATE ── */}
        {loading && !data && (
          <>
            <div className="rounded-2xl p-6 mb-6 animate-pulse" style={{ background: '#13131A', border: '1px solid #FFFFFF10', height: 120 }} />
            <SectionLabel label="Growth" />
            <Grid>{skeletons.slice(0, 4).map((_, i) => <CardSkeleton key={i} />)}</Grid>
            <SectionLabel label="Pipeline" />
            <Grid>{skeletons.slice(0, 4).map((_, i) => <CardSkeleton key={i} />)}</Grid>
            <SectionLabel label="Portfolio & Financial" />
            <Grid>{skeletons.slice(0, 4).map((_, i) => <CardSkeleton key={i} />)}</Grid>
            <Grid>{skeletons.slice(0, 4).map((_, i) => <CardSkeleton key={i} />)}</Grid>
          </>
        )}

        {/* ── DATA STATE ── */}
        {data && (
          <>
            {/* ZONE 1: Brief */}
            <BriefZone brief={brief} briefLoading={briefLoading} />

            {/* ── ZONE 2: METRIC CARDS ── */}

            {/* Row 1 — Growth */}
            <SectionLabel label="Growth" />
            <Grid>
              {/* 1. Total JETAs */}
              <MetricCard
                title="Total JETAs"
                subtitle="Driver of all growth"
                current={data.totalJetas.current}
                goal={GOALS.jetas}
                deltaPills={data.totalJetas.deltaPills}
                interpretation={goalInterpretation(data.totalJetas.current, GOALS.jetas, 'month')}
              >
                <Sparkline data={data.totalJetas.trend} valueKey="cumulative" color="#1B4F8A" goal={GOALS.jetas} dateRange={dateRange} />
              </MetricCard>

              {/* 2. Total Clients */}
              <MetricCard
                title="Total Clients"
                subtitle="Leading indicator for portfolio growth"
                current={data.totalClients.current}
                goal={GOALS.clients}
                deltaPills={data.totalClients.deltaPills}
                interpretation={goalInterpretation(data.totalClients.current, GOALS.clients, 'month')}
              >
                <Sparkline data={data.totalClients.trend} valueKey="cumulative" color="#1B4F8A" goal={GOALS.clients} dateRange={dateRange} />
              </MetricCard>

              {/* 3. New Leads */}
              <MetricCard
                title="New Leads"
                subtitle="Leading indicator for growth"
                current={data.newLeads.current}
                deltaPills={data.newLeads.deltaPills}
              >
                <Sparkline data={data.newLeads.trend} valueKey="count" color="#30D158" dateRange={dateRange} />
              </MetricCard>

              {/* 4. JETAs in Training */}
              <MetricCard
                title="JETAs in Training"
                subtitle="Leading indicator for growth"
                current={data.jetasInTraining.current}
                deltaPills={data.jetasInTraining.deltaPills}
              >
                <Sparkline data={data.jetasInTraining.trend} valueKey="count" color="#FF9F0A" dateRange={dateRange} />
              </MetricCard>
            </Grid>

            {/* Row 2 — Pipeline */}
            <SectionLabel label="Pipeline" />
            <Grid>
              {/* 5. JETAs Waiting to Inaugurate */}
              <MetricCard
                title="JETAs Waiting to Inaugurate"
                subtitle="Lagging indicator for growth"
                current={data.jetasWaiting.current}
                deltaPills={data.jetasWaiting.deltaPills}
              >
                <Sparkline data={data.jetasWaiting.trend} valueKey="count" color="#FF9F0A" dateRange={dateRange} />
              </MetricCard>

              {/* 6. Wealth Club */}
              <MetricCard
                title="Total in Wealth Club"
                subtitle="North Star"
                current={data.wealthClub.current}
                goal={GOALS.wealthClub}
                deltaPills={data.wealthClub.deltaPills}
                interpretation={goalInterpretation(data.wealthClub.current, GOALS.wealthClub, 'month')}
              >
                <Sparkline data={data.wealthClub.trend} valueKey="cumulative" color="#30D158" goal={GOALS.wealthClub} dateRange={dateRange} />
              </MetricCard>

              {/* 7. Phase 2 Homebuying */}
              <MetricCard
                title="Phase 2 Homebuying"
                subtitle="Key wealth indicator"
                current={data.phase2Homebuying.current}
                deltaPills={data.phase2Homebuying.deltaPills}
              >
                <Sparkline data={data.phase2Homebuying.trend} valueKey="count" color="#1B4F8A" dateRange={dateRange} />
              </MetricCard>

              {/* 8. Support Plans — Donut */}
              {(() => {
                const pct = data.supportPlans.percent;
                const color = pct >= 80 ? '#30D158' : pct >= 60 ? '#FF9F0A' : '#FF453A';
                return (
                  <MetricCard
                    title="% with Support Plans"
                    subtitle="Leading indicator for PAR"
                    current={`${pct}%`}
                    statusColor={color}
                    interpretation={`${data.supportPlans.withPlan} of ${data.supportPlans.total} active JETAs`}
                  >
                    <DonutChart
                      percent={pct}
                      label={`${data.supportPlans.withPlan} of ${data.supportPlans.total} JETAs`}
                    />
                  </MetricCard>
                );
              })()}
            </Grid>

            {/* Row 3 — Portfolio & Financial */}
            <SectionLabel label="Portfolio & Financial" />
            <Grid>
              {/* 9. PAR>1 */}
              {(() => {
                const color = PARColor(data.par1.percent, 7, 10);
                return (
                  <MetricCard
                    title="PAR > 1"
                    subtitle="Leading indicator for portfolio health"
                    current={fmtPct(data.par1.percent)}
                    statusColor={color}
                    reverseDeltas
                    interpretation={`${data.par1.count} of ${data.par1.totalActive} loans · ${data.par1.wowDelta >= 0 ? '↑' : '↓'}${Math.abs(data.par1.wowDelta).toFixed(1)}% WoW`}
                  >
                    <Sparkline data={data.par1.trend} valueKey="par1" color={color} dateRange={dateRange} formatValue={(v) => v.toFixed(1) + '%'} />
                  </MetricCard>
                );
              })()}

              {/* 10. PAR>30 */}
              {(() => {
                const color = PARColor(data.par30.percent, 3, 5);
                return (
                  <MetricCard
                    title="PAR > 30"
                    subtitle="Lagging indicator for portfolio health"
                    current={fmtPct(data.par30.percent)}
                    statusColor={color}
                    reverseDeltas
                    interpretation={`${data.par30.count} of ${data.par30.totalActive} loans · ${data.par30.wowDelta >= 0 ? '↑' : '↓'}${Math.abs(data.par30.wowDelta).toFixed(1)}% WoW`}
                  >
                    <Sparkline data={data.par30.trend} valueKey="par30" color={color} dateRange={dateRange} formatValue={(v) => v.toFixed(1) + '%'} />
                  </MetricCard>
                );
              })()}

              {/* 11. Renewal Rate in Green */}
              {(() => {
                const p = data.renewalGreen.percent;
                const color = p >= 80 ? '#30D158' : p >= 60 ? '#FF9F0A' : '#FF453A';
                return (
                  <MetricCard
                    title="Renewal Rate in Green"
                    subtitle="Business breaks with decline"
                    current={`${p}%`}
                    statusColor={color}
                    interpretation={`${data.renewalGreen.green} of ${data.renewalGreen.total} renewals YTD`}
                  >
                    <Sparkline data={data.renewalGreen.trend} valueKey="count" color={color} dateRange={dateRange} formatValue={(v) => v + '%'} />
                  </MetricCard>
                );
              })()}

              {/* 12. Interest Income YTD */}
              {(() => {
                const pct = data.interestIncome.percent;
                const color = pct >= 80 ? '#30D158' : pct >= 50 ? '#FF9F0A' : '#FF453A';
                return (
                  <MetricCard
                    title="Interest Income YTD"
                    subtitle="Must make up in other areas"
                    current={fmtDollar(data.interestIncome.ytd)}
                    goal={GOALS.interestIncomeYTD}
                    statusColor={color}
                    deltaPills={data.interestIncome.deltaPills}
                    interpretation={goalInterpretation(data.interestIncome.ytd, GOALS.interestIncomeYTD, 'month')}
                  >
                    <BarChart data={data.interestIncome.trend} valueKey="count" monthlyGoal={data.interestIncome.monthlyGoal} color="#1B4F8A" height={80} />
                  </MetricCard>
                );
              })()}
            </Grid>

            {/* Row 4 */}
            <Grid>
              {/* 13. Quarterly Funds Raised — placeholder */}
              <MetricCard
                title="Quarterly Funds Raised"
                subtitle="Fundraising performance"
                placeholder="Coming soon"
              />

              {/* 14. New NSFs */}
              {(() => {
                const trend = data.nsfs.trend;
                const isDecline = trend.length >= 2 && trend[trend.length - 1].count < trend[trend.length - 2].count;
                const color = isDecline ? '#30D158' : '#FF453A';
                return (
                  <MetricCard
                    title="New NSFs"
                    subtitle="Key focus for improvement"
                    current={data.nsfs.current}
                    statusColor={color}
                    reverseDeltas
                    deltaPills={data.nsfs.deltaPills}
                    interpretation={isDecline ? 'Trending down — good direction' : 'Trending up — needs attention'}
                  >
                    <Sparkline data={data.nsfs.trend} valueKey="count" color={color} dateRange={dateRange} />
                  </MetricCard>
                );
              })()}

              {/* 15. Credit Reporting Opt-in */}
              {(() => {
                const pct = data.creditReporting.percent;
                const color = pct >= 70 ? '#30D158' : pct >= 50 ? '#FF9F0A' : '#FF453A';
                return (
                  <MetricCard
                    title="Credit Reporting Opt-in"
                    subtitle="Theory of change metric"
                    current={`${pct}%`}
                    statusColor={color}
                    interpretation={`${data.creditReporting.optedIn} of ${data.creditReporting.total} on-time payers`}
                  >
                    <Sparkline
                      data={data.creditReporting.trend}
                      valueKey="count"
                      color={color}
                      dateRange={dateRange}
                      formatValue={(v) => `${v} opted in`}
                    />
                  </MetricCard>
                );
              })()}

              {/* 16. 3-Month Capital Gap — placeholder */}
              <MetricCard
                title="3-Month Capital Gap"
                subtitle="If negative it's a fire alarm"
                placeholder="Coming soon — migrating from Google Sheets"
              />
            </Grid>

            {/* ZONE 4: Weekly Comparison Strip */}
            <div style={{ marginTop: 28 }}>
              <WeeklyStrip data={data.weeklyComparison} />
            </div>

            {/* ZONE 3: Delinquency Table */}
            <div className="mt-3">
              <DelinquencyTable
                rows={data.delinquencyTable}
                sfInstanceUrl={data.sfInstanceUrl}
              />
            </div>

            <div className="pb-12" />
          </>
        )}
      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .brief-animate { animation: fadeUp 0.4s ease forwards; }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
}
