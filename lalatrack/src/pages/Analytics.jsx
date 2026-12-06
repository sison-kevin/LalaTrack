import { useMemo } from 'react'
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CircleDollarSign,
  Target,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { calculateTrade, formatMoney } from '../util/trading'

const COLORS = [
  'var(--mint)',
  'var(--blue)',
  'var(--amber)',
  'var(--purple)',
  'var(--red)',
]

function formatDay(value) {
  if (!value) return '—'
  if (Number.isNaN(new Date(`${value}T00:00:00`).getTime())) return 'Undated'
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(`${value}T00:00:00`))
}

export default function Analytics({ trades = [], currency }) {
  const results = useMemo(
    () =>
      trades.map(trade => ({
        ...trade,
        ...calculateTrade(trade),
      })),
    [trades]
  )

  const summary = useMemo(() => {
    const wins = results.filter(trade => trade.netPnL > 0)
    const losses = results.filter(trade => trade.netPnL < 0)
    const grossWins = wins.reduce((sum, trade) => sum + trade.netPnL, 0)
    const grossLosses = Math.abs(
      losses.reduce((sum, trade) => sum + trade.netPnL, 0)
    )

    return {
      net: results.reduce((sum, trade) => sum + trade.netPnL, 0),
      winRate: results.length ? (wins.length / results.length) * 100 : 0,
      averageWin: wins.length ? grossWins / wins.length : 0,
      averageLoss: losses.length ? grossLosses / losses.length : 0,
      profitFactor: grossLosses ? grossWins / grossLosses : null,
    }
  }, [results])

  const performance = useMemo(() => {
    const perDay = new Map()
    results.forEach(trade => {
      const day = trade.tradeDate || 'Undated'
      perDay.set(day, (perDay.get(day) ?? 0) + trade.netPnL)
    })

    return [...perDay.entries()]
      .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
      .reduce((points, [date, pnl]) => {
        const cumulative =
          (points[points.length - 1]?.cumulative ?? 0) + pnl
        return [
          ...points,
          { date, label: formatDay(date), pnl, cumulative },
        ]
      }, [])
  }, [results])

  const pairs = useMemo(() => {
    const totals = new Map()
    results.forEach(trade => {
      const pair = trade.symbol || trade.pair || 'Unknown'
      totals.set(pair, (totals.get(pair) ?? 0) + trade.netPnL)
    })

    return [...totals.entries()]
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
      .slice(0, 5)
  }, [results])

  const money = value => formatMoney(value, currency)

  return (
    <div className="dashboard app-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><BarChart3 size={14} /> PERFORMANCE INTELLIGENCE</div>
          <h1>Analytics</h1>
          <p>Understand your edge with results from your recorded trades.</p>
        </div>
        <div className="data-badge">{trades.length} trades analyzed</div>
      </div>

      <section className="stats-grid analytics-summary">
        <article className="stat-card">
          <div className="stat-top"><span>Net P&L</span><CircleDollarSign size={17} /></div>
          <h2 className={summary.net >= 0 ? 'positive' : 'negative'}>{money(summary.net)}</h2>
          <p>After recorded fees</p>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>Win rate</span><Target size={17} /></div>
          <h2>{summary.winRate.toFixed(1)}%</h2>
          <p>Winning trades / all trades</p>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>Profit factor</span><Activity size={17} /></div>
          <h2>{summary.profitFactor === null ? '—' : summary.profitFactor.toFixed(2)}</h2>
          <p>Gross wins / gross losses</p>
        </article>
        <article className="stat-card">
          <div className="stat-top"><span>Average win / loss</span><ArrowUpRight size={17} /></div>
          <h2>{money(summary.averageWin)} <span className="muted-inline">/</span> {money(summary.averageLoss)}</h2>
          <p>Average realized result</p>
        </article>
      </section>

      <div className="analytics-grid">
        <section className="panel analytics-chart-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">CUMULATIVE PERFORMANCE</div>
              <h2>Net P&L over time</h2>
            </div>
            <span className="chart-legend"><i /> Cumulative P&L</span>
          </div>
          {performance.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={performance} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="analyticsPnlGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--mint)" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="var(--mint)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="var(--line)" strokeDasharray="3 5" vertical={false} />
                <XAxis dataKey="label" stroke="var(--muted)" tickLine={false} axisLine={false} />
                <YAxis
                  stroke="var(--muted)"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={value => money(value)}
                  width={82}
                />
                <Tooltip
                  contentStyle={{
                    color: 'var(--text)',
                    background: 'var(--surface-raised)',
                    border: '1px solid var(--line)',
                    borderRadius: 12,
                  }}
                  formatter={value => [money(value), 'Cumulative P&L']}
                  labelStyle={{ color: 'var(--muted-strong)' }}
                />
                <Area type="monotone" dataKey="cumulative" stroke="var(--mint)" strokeWidth={2.5} fill="url(#analyticsPnlGradient)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-empty"><Activity size={24} /><p>Record trades to see your performance curve.</p></div>
          )}
        </section>

        <section className="panel pair-performance-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">BY MARKET</div>
              <h2>Pair contribution</h2>
            </div>
          </div>
          {pairs.length ? (
            <>
              <div className="pair-chart">
                <ResponsiveContainer width="100%" height={190}>
                  <PieChart>
                    <Pie data={pairs} dataKey="value" nameKey="name" innerRadius={55} outerRadius={78} paddingAngle={4} stroke="none">
                      {pairs.map((pair, index) => (
                        <Cell key={pair.name} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={value => money(value)}
                      contentStyle={{
                        color: 'var(--text)',
                        background: 'var(--surface-raised)',
                        border: '1px solid var(--line)',
                        borderRadius: 12,
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="pair-legend">
                {pairs.map((pair, index) => (
                  <div className="pair-legend-row" key={pair.name}>
                    <span><i style={{ background: COLORS[index % COLORS.length] }} />{pair.name}</span>
                    <strong className={pair.value >= 0 ? 'positive' : 'negative'}>
                      {pair.value >= 0 ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                      {money(pair.value)}
                    </strong>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="chart-empty"><Target size={24} /><p>Pair breakdown appears after your first trade.</p></div>
          )}
        </section>
      </div>

      <section className="panel analytics-table-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">TRADE QUALITY</div>
            <h2>Latest closed positions</h2>
          </div>
        </div>
        <div className="analytics-trade-list">
          {[...results]
            .sort((a, b) => String(b.tradeDate ?? '').localeCompare(String(a.tradeDate ?? '')))
            .slice(0, 6)
            .map(trade => (
              <div className="analytics-trade-row" key={trade.id}>
                <div>
                  <strong>{trade.symbol || trade.pair || 'Unknown pair'}</strong>
                  <span>{trade.tradeDate || 'Undated'} <i /> {trade.tradeType || 'SPOT'} · {trade.direction || 'LONG'}</span>
                </div>
                <strong className={trade.netPnL >= 0 ? 'positive' : 'negative'}>{money(trade.netPnL)}</strong>
              </div>
            ))}
          {!results.length && <div className="inline-empty">No closed trades to analyze yet.</div>}
        </div>
      </section>
    </div>
  )
}
