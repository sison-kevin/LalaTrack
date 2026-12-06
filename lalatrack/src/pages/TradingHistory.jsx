import { useMemo, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  Search,
} from 'lucide-react'

import {
  calculateTrade,
  convertCurrency,
  formatMoney,
} from '../util/trading'

function exportTrades(trades, currency) {
  const columns = [
    'Date',
    'Pair',
    'Type',
    'Direction',
    `Entry (${currency})`,
    `Exit (${currency})`,
    'Quantity',
    `Fees (${currency})`,
    `Net P&L (${currency})`,
    'Notes',
  ]
  const values = trades.map(trade => {
    const result = calculateTrade(trade)
    return [
      trade.tradeDate ?? '',
      trade.symbol ?? trade.pair ?? '',
      trade.tradeType ?? '',
      trade.direction ?? '',
      convertCurrency(Number(trade.entryPrice) || 0, 'USD', currency),
      convertCurrency(Number(trade.exitPrice) || 0, 'USD', currency),
      trade.quantity ?? '',
      convertCurrency(Number(trade.fees) || 0, 'USD', currency),
      convertCurrency(result.netPnL, 'USD', currency),
      trade.notes ?? '',
    ]
  })
  const csv = [columns, ...values]
    .map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(','))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `lalatrack-history-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export default function TradingHistory({ trades = [], currency }) {
  const [search, setSearch] = useState('')
  const [resultFilter, setResultFilter] = useState('ALL')
  const [typeFilter, setTypeFilter] = useState('ALL')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const filtered = useMemo(
    () =>
      [...trades]
        .filter(trade => {
          const pair = String(trade.symbol ?? trade.pair ?? '')
          const pnl = calculateTrade(trade).netPnL
          const matchesQuery = pair.toLowerCase().includes(search.toLowerCase())
          const matchesResult =
            resultFilter === 'ALL' ||
            (resultFilter === 'WIN' && pnl > 0) ||
            (resultFilter === 'LOSS' && pnl < 0) ||
            (resultFilter === 'BREAKEVEN' && pnl === 0)
          const matchesType = typeFilter === 'ALL' || trade.tradeType === typeFilter
          const matchesFrom = !fromDate || trade.tradeDate >= fromDate
          const matchesTo = !toDate || trade.tradeDate <= toDate
          return matchesQuery && matchesResult && matchesType && matchesFrom && matchesTo
        })
        .sort((a, b) => String(b.tradeDate ?? '').localeCompare(String(a.tradeDate ?? ''))),
    [trades, search, resultFilter, typeFilter, fromDate, toDate]
  )

  const periodPnl = filtered.reduce(
    (sum, trade) => sum + calculateTrade(trade).netPnL,
    0
  )

  return (
    <div className="dashboard app-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow"><CalendarDays size={14} /> EXECUTION LOG</div>
          <h1>Trading history</h1>
          <p>Review, filter, and export your completed trades.</p>
        </div>
        <button className="secondary-button export-button" onClick={() => exportTrades(filtered, currency)} disabled={!filtered.length}>
          <ArrowDownToLine size={16} /> Export CSV
        </button>
      </div>

      <section className="history-summary">
        <div><span>Visible records</span><strong>{filtered.length} <small>/ {trades.length}</small></strong></div>
        <div><span>Filtered net P&L</span><strong className={periodPnl >= 0 ? 'positive' : 'negative'}>{formatMoney(periodPnl, currency)}</strong></div>
        <div><span>Winning trades</span><strong>{filtered.filter(trade => calculateTrade(trade).netPnL > 0).length}</strong></div>
      </section>

      <section className="panel history-panel">
        <div className="history-filters">
          <label className="history-search">
            <Search size={16} />
            <input value={search} onChange={event => setSearch(event.target.value)} placeholder="Search pair..." />
          </label>
          <select value={typeFilter} onChange={event => setTypeFilter(event.target.value)} aria-label="Filter by trade type">
            <option value="ALL">All types</option>
            <option value="SPOT">Spot</option>
            <option value="FUTURES">Futures</option>
          </select>
          <select value={resultFilter} onChange={event => setResultFilter(event.target.value)} aria-label="Filter by result">
            <option value="ALL">All results</option>
            <option value="WIN">Winners</option>
            <option value="LOSS">Losers</option>
            <option value="BREAKEVEN">Breakeven</option>
          </select>
          <label className="date-filter"><span>From</span><input type="date" value={fromDate} onChange={event => setFromDate(event.target.value)} /></label>
          <label className="date-filter"><span>To</span><input type="date" value={toDate} onChange={event => setToDate(event.target.value)} /></label>
        </div>

        <div className="table-scroll">
          <table className="trade-table history-table">
            <thead>
              <tr><th>Date</th><th>Market</th><th>Side</th><th>Entry ({currency})</th><th>Exit ({currency})</th><th>Quantity</th><th>Fees</th><th>Net result</th></tr>
            </thead>
            <tbody>
              {filtered.map(trade => {
                const pnl = calculateTrade(trade).netPnL
                return (
                  <tr key={trade.id}>
                    <td>{trade.tradeDate || '—'}</td>
                    <td><strong>{trade.symbol || trade.pair || '—'}</strong><span className="table-subtext">{trade.tradeType || 'SPOT'}</span></td>
                    <td><span className={`side-pill ${(trade.direction || 'LONG').toLowerCase()}`}>{trade.direction || 'LONG'}</span></td>
                    <td>{formatMoney(Number(trade.entryPrice || 0), currency, 6)}</td>
                    <td>{formatMoney(Number(trade.exitPrice || 0), currency, 6)}</td>
                    <td>{Number(trade.quantity || 0).toLocaleString(undefined, { maximumFractionDigits: 6 })}</td>
                    <td>{formatMoney(Number(trade.fees || 0), currency)}</td>
                    <td><strong className={pnl >= 0 ? 'positive' : 'negative'}>{pnl >= 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}{formatMoney(pnl, currency)}</strong></td>
                  </tr>
                )
              })}
              {!filtered.length && (
                <tr><td colSpan="8"><div className="journal-empty"><Search size={28} /><h3>No matching trades</h3><p>Adjust your search or filters to see more results.</p></div></td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
