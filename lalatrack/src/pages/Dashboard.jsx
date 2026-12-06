
import { lazy, Suspense, useState } from 'react'
import {
  Wallet,
  TrendingUp,
  Target,
  Activity,
  Plus,
  Pencil,
  Save,
  X,
} from 'lucide-react'

import StatCard from '../components/StatCard'

import {
  calculateStatistics,
  calculateTrade,
  formatMoney,
  PHP_PER_USD,
} from '../util/trading'

const PerformanceChart = lazy(() => import('../components/PerformanceChart'))

export default function Dashboard({
  currency,
  trades = [],
  startingCapital,
  onStartingCapitalChange,
  onNavigate,
}) {
  const [editingCapital, setEditingCapital] = useState(false)
  const [capitalInput, setCapitalInput] = useState(null)
  const [capitalSaving, setCapitalSaving] = useState(false)
  const [capitalError, setCapitalError] = useState('')
  const displayedStartingCapital = currency === 'PHP'
    ? startingCapital * PHP_PER_USD
    : startingCapital
  const currentInputValue = capitalInput
    ? Number(capitalInput.currency === 'PHP'
      ? capitalInput.amount / PHP_PER_USD
      : capitalInput.amount) * (currency === 'PHP' ? PHP_PER_USD : 1)
    : displayedStartingCapital
  const capitalInputValue = currentInputValue.toFixed(2)
  const stats = calculateStatistics(trades, startingCapital)

  // Capital and P&L are stored in USD-equivalent values.
  const capital = stats.balance
  const target = 100000 / 58.5

  const progress = Math.max(
    0,
    (capital / target) * 100
  )

  const recentTrades = [...trades]
    .sort((a, b) =>
      String(b.tradeDate ?? '').localeCompare(String(a.tradeDate ?? ''))
    )
    .slice(0, 5)
  const bestTrade = trades.reduce(
    (best, trade) => Math.max(best, calculateTrade(trade).netPnL),
    0
  )
  const monthlyPnL = trades
    .filter(trade => trade.tradeDate?.slice(0, 7) === new Date().toISOString().slice(0, 7))
    .reduce((sum, trade) => sum + calculateTrade(trade).netPnL, 0)

  async function saveCapital(event) {
    event.preventDefault()
    const amount = Number(capitalInputValue)

    if (!Number.isFinite(amount) || amount <= 0) {
      setCapitalError('Enter an amount greater than zero.')
      return
    }

    if (amount === Number(displayedStartingCapital.toFixed(2))) {
      setEditingCapital(false)
      setCapitalError('')
      return
    }

    setCapitalSaving(true)
    setCapitalError('')
    try {
      const amountInUsd = currency === 'PHP'
        ? amount / PHP_PER_USD
        : amount
      await onStartingCapitalChange(amountInUsd)
      setEditingCapital(false)
      setCapitalInput(null)
    } catch (error) {
      console.error('Unable to save starting capital:', error)
      setCapitalError(error.message || 'Unable to save your starting capital.')
    } finally {
      setCapitalSaving(false)
    }
  }

  return (
    <div className="dashboard app-page">

      <div className="page-heading">
        <div>
          <div className="eyebrow"><Activity size={14} /> MARKET OVERVIEW</div>
          <h1>Dashboard</h1>
          <p>One clear view of your trading performance and account health.</p>
        </div>

        <button
          className="primary-button"
          onClick={() => onNavigate('Trade Journal')}
        >
          <Plus size={18} />
          Log a trade
        </button>
      </div>

      <div className="welcome-banner">
        <div>
          <span className="banner-label">YOUR TRADING DESK</span>
          <h2>Trade with a plan. Review every move.</h2>
          <p>
            Your journal, risk controls, and performance — together in one workspace.
          </p>
        </div>
        <div className="banner-market-status"><span className="status-dot" /> PRIVATE WORKSPACE</div>
      </div>

      <div className="section-heading">
        <div>
          <h3>Account overview</h3>
          <span>Updated from your completed trades</span>
        </div>
        <button
          type="button"
          className="text-button capital-edit-trigger"
          onClick={() => {
            setCapitalError('')
            setCapitalInput(null)
            setEditingCapital(value => !value)
          }}
        >
          <Pencil size={14} />
          Edit starting capital
        </button>
      </div>

      {editingCapital && (
        <form className="capital-editor panel" onSubmit={saveCapital}>
          <div className="capital-editor-copy">
            <strong>Starting capital</strong>
            <span>Updates your dashboard and trading planner across devices.</span>
          </div>
          <label className="capital-editor-field" htmlFor="starting-capital">
            <span>{currency}</span>
            <input
              id="starting-capital"
              type="number"
              min="0.01"
              step="any"
              inputMode="decimal"
              value={capitalInputValue}
              onChange={event => setCapitalInput({
                amount: event.target.value,
                currency,
              })}
              required
            />
          </label>
          <div className="capital-editor-actions">
            <button
              type="submit"
              className="primary-button"
              disabled={capitalSaving}
            >
              <Save size={15} />
              {capitalSaving ? 'Saving...' : 'Save capital'}
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={capitalSaving}
              onClick={() => {
                setEditingCapital(false)
                setCapitalError('')
                setCapitalInput(null)
              }}
            >
              <X size={15} />
              Cancel
            </button>
          </div>
          {capitalError && (
            <p className="form-error" role="alert">{capitalError}</p>
          )}
        </form>
      )}

      <div className="stats-grid">

        <StatCard
          title="Total Capital"
          value={formatMoney(capital, currency)}
          subtitle="Starting balance + realized P&L"
          icon={Wallet}
          color="blue"
        />

        <StatCard
          title="Total Profit / Loss"
          value={formatMoney(stats.totalPnL, currency)}
          subtitle="All-time realized result"
          icon={TrendingUp}
          color={stats.totalPnL >= 0 ? 'green' : 'orange'}
        />

        <StatCard
          title="Win Rate"
          value={`${stats.winRate.toFixed(1)}%`}
          subtitle={`${stats.winningTrades} wins · ${stats.losingTrades} losses`}
          icon={Target}
          color="purple"
        />

        <StatCard
          title="Total Trades"
          value={stats.totalTrades}
          subtitle="Completed positions"
          icon={Activity}
          color="orange"
        />

      </div>

      <div className="dashboard-insights">
        <div className="insight-strip">
          <div><span>THIS MONTH</span><strong className={monthlyPnL >= 0 ? 'positive' : 'negative'}>{formatMoney(monthlyPnL, currency)}</strong></div>
          <div><span>BEST TRADE</span><strong className={bestTrade >= 0 ? 'positive' : 'negative'}>{formatMoney(bestTrade, currency)}</strong></div>
          <div><span>ACTIVE MARKET</span><strong>Crypto · Spot & Futures</strong></div>
        </div>
      </div>

      <div className="content-grid">

        <div className="panel performance-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">REALIZED PERFORMANCE</div>
              <h3>Cumulative net P&L</h3>
            </div>
            <button className="text-button" onClick={() => onNavigate('Analytics')}>View analytics</button>
          </div>

          <Suspense fallback={<div className="chart-loading">Preparing performance chart...</div>}>
            <PerformanceChart currency={currency} trades={trades} />
          </Suspense>
        </div>

        <div className="panel goal-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">CAPITAL MILESTONE</div>
              <h3>Growth target</h3>
            </div>
            <Target size={21} />
          </div>

          <div className="goal-amount">
            <h2>{formatMoney(capital, currency)}</h2>
            <span>
              current capital · target {formatMoney(target, currency)}
            </span>
          </div>

          <div className="progress-track">
            <div
              className="progress-fill"
              style={{
                width: `${Math.min(progress, 100)}%`,
              }}
            />
          </div>

          <div className="goal-footer">
            <span>{progress.toFixed(1)}% completed</span>
            <strong>
              {formatMoney(target - capital, currency)} remaining
            </strong>
          </div>

          <div className="goal-note">
            <Target size={17} />
            <span>Capital growth goal</span>
          </div>
        </div>

      </div>

      <div className="panel recent-panel">

        <div className="panel-heading">
          <div>
            <div className="eyebrow">LATEST ACTIVITY</div>
            <h3>Recent trades</h3>
          </div>

          <button
            className="text-button"
            onClick={() => onNavigate('Trade Journal')}
          >
            Open journal
          </button>
        </div>

        {recentTrades.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">
              <Activity size={25} />
            </div>

            <h3>Your journal is ready</h3>
            <p>
              Add your first completed position to start tracking real performance.
            </p>

            <button
              className="primary-button"
              onClick={() => onNavigate('Trade Journal')}
            >
              <Plus size={17} />
              Record first trade
            </button>
          </div>
        ) : (
          <div className="recent-trades-list">
            {recentTrades.map(trade => {
              const { netPnL } = calculateTrade(trade)

              return (
                <div className="recent-trade" key={trade.id}>
                  <div>
                    <strong>{trade.symbol || trade.pair || 'Unknown pair'}</strong>
                    <span>
                      {trade.tradeType || 'SPOT'} · {trade.direction || 'LONG'} · {trade.tradeDate || 'Undated'}
                    </span>
                  </div>

                  <strong className={netPnL >= 0 ? 'positive' : 'negative'}>
                    {formatMoney(netPnL, currency)}
                  </strong>
                </div>
              )
            })}
          </div>
        )}

      </div>

      <footer className="dashboard-footer">
        <span>LALATRACK · PRIVATE WORKSPACE</span>
        <span>Trade disciplined. Review consistently.</span>
      </footer>

    </div>
  )
}
