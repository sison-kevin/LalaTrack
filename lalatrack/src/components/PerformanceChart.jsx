
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { Activity } from 'lucide-react'

import { calculateTrade, formatMoney } from '../util/trading'

function getChartData(trades) {
  const pnlByDay = new Map()

  trades.forEach(trade => {
    const date = trade.tradeDate || 'Undated'
    pnlByDay.set(
      date,
      (pnlByDay.get(date) ?? 0) + calculateTrade(trade).netPnL
    )
  })

  let cumulative = 0
  return [...pnlByDay.entries()]
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, pnl]) => {
      cumulative += pnl
      return {
        date,
        label: date === 'Undated' || Number.isNaN(new Date(`${date}T00:00:00`).getTime())
          ? 'Undated'
          : new Intl.DateTimeFormat(undefined, {
              month: 'short',
              day: 'numeric',
            }).format(new Date(`${date}T00:00:00`)),
        pnl,
        cumulative,
      }
    })
}

export default function PerformanceChart({ currency, trades = [] }) {
  const data = getChartData(trades)
  const formatValue = value => formatMoney(value, currency)

  return (
    <div className="chart-container">
      {data.length ? (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={data} margin={{ top: 8, right: 12, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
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
              tickFormatter={formatValue}
              width={82}
            />
            <Tooltip
              contentStyle={{
                color: 'var(--text)',
                background: 'var(--surface-raised)',
                border: '1px solid var(--line)',
                borderRadius: 12,
              }}
              formatter={value => [formatValue(value), 'Cumulative P&L']}
              labelStyle={{ color: 'var(--muted-strong)' }}
            />
            <Area type="monotone" dataKey="cumulative" stroke="var(--mint)" strokeWidth={2.5} fill="url(#profitGradient)" />
          </AreaChart>
        </ResponsiveContainer>
      ) : (
        <div className="chart-empty">
          <Activity size={24} />
          <p>Record a trade to start your performance curve.</p>
        </div>
      )}
    </div>
  )
}
