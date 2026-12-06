
import { useEffect, useState } from 'react'
import {
  CalendarDays,
  Check,
  CircleCheck,
  Target,
  ShieldCheck,
  Clock,
  Save,
  RotateCcw,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import {
  calculateTrade,
  convertCurrency,
  DEFAULT_CAPITAL,
  formatMoney,
} from '../util/trading'

const DAYS = [
  'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday', 'Sunday'
]

const DEFAULT_TRADING_DAYS = [
  'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday'
]

function progressStorageKey(userId) {
  return `tradetrack_plan_progress_${userId}`
}

function dailyPlanViewKey(userId) {
  return `tradetrack_daily_plan_view_${userId}`
}

function loadDailyPlanView(userId) {
  try {
    return localStorage.getItem(dailyPlanViewKey(userId)) !== 'form'
  } catch (error) {
    console.error('Unable to load daily plan view preference:', error)
    return true
  }
}

function saveDailyPlanView(userId, showDailyPlan) {
  try {
    localStorage.setItem(
      dailyPlanViewKey(userId),
      showDailyPlan ? 'daily' : 'form'
    )
    return true
  } catch (error) {
    console.error('Unable to save daily plan view preference:', error)
    return false
  }
}

function loadLegacyProgress(userId) {
  try {
    const saved = localStorage.getItem(progressStorageKey(userId))
    const parsed = saved ? JSON.parse(saved) : {}
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {}
  } catch (error) {
    console.error('Unable to load legacy daily plan progress:', error)
    return {}
  }
}

async function loadProgress(userId, plannedSessions = []) {
  const { data, error } = await supabase
    .from('trading_plan_daily_progress')
    .select('session_date, achieved')
    .eq('user_id', userId)

  if (error) throw error

  const progress = Object.fromEntries(
    (data ?? []).map(row => [row.session_date, Boolean(row.achieved)])
  )
  const legacyRows = Object.entries(loadLegacyProgress(userId))
    .filter(([dateKey, achieved]) =>
      /^\d{4}-\d{2}-\d{2}$/.test(dateKey) &&
      typeof achieved === 'boolean' &&
      !Object.prototype.hasOwnProperty.call(progress, dateKey)
    )
    .map(([session_date, achieved]) => ({
      user_id: userId,
      session_date,
      achieved,
      updated_at: new Date().toISOString(),
    }))
  for (const row of legacyRows) {
    progress[row.session_date] = row.achieved
  }

  const plannedRows = plannedSessions
    .filter(session =>
      !Object.prototype.hasOwnProperty.call(progress, session.dateKey)
    )
    .map(session => ({
      user_id: userId,
      session_date: session.dateKey,
      achieved: false,
      updated_at: new Date().toISOString(),
    }))
  const rowsToCreate = [...legacyRows, ...plannedRows]

  for (let offset = 0; offset < rowsToCreate.length; offset += 500) {
    const { error: saveError } = await supabase
      .from('trading_plan_daily_progress')
      .upsert(rowsToCreate.slice(offset, offset + 500), {
        onConflict: 'user_id,session_date',
        ignoreDuplicates: true,
      })

    if (saveError) throw saveError
  }

  if (rowsToCreate.length > 0) {
    const { data: refreshedRows, error: refreshError } = await supabase
      .from('trading_plan_daily_progress')
      .select('session_date, achieved')
      .eq('user_id', userId)

    if (refreshError) throw refreshError

    for (const row of refreshedRows ?? []) {
      progress[row.session_date] = Boolean(row.achieved)
    }
  }

  try {
    localStorage.removeItem(progressStorageKey(userId))
  } catch (storageError) {
    console.error('Unable to clear migrated daily plan progress:', storageError)
  }

  return progress
}

function getPlannedSessions(startDate, targetDate, tradingDays = []) {
  if (!startDate || !targetDate) return []

  const start = Date.parse(`${startDate}T00:00:00Z`)
  const end = Date.parse(`${targetDate}T00:00:00Z`)
  const dayCount = Math.floor((end - start) / 86400000) + 1

  if (!Number.isFinite(start) || !Number.isFinite(end) || dayCount <= 0) {
    return []
  }

  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(start + index * 86400000)
    const dateKey = date.toISOString().slice(0, 10)
    const weekday = DAYS[(date.getUTCDay() + 6) % 7]
    return {
      dateKey,
      weekday,
      isTradingDay: tradingDays.includes(weekday),
    }
  })
    .map((session, index) => ({ ...session, dayNumber: index + 1 }))
}

function createDefaultPlan(startingBalance = DEFAULT_CAPITAL) {
  return {
    plan_name: 'My Trading Plan',
    currency: 'USD',
    starting_balance: String(startingBalance),
    target_balance: String(convertCurrency(100000, 'PHP', 'USD')),
    start_date: new Date().toISOString().slice(0, 10),
    target_date: '',
    daily_profit_target: String(convertCurrency(271.23, 'PHP', 'USD')),
    max_daily_loss: String(convertCurrency(100, 'PHP', 'USD')),
    risk_per_trade: '2',
    trading_days: DEFAULT_TRADING_DAYS,
    session_start: '08:00',
    session_end: '17:00',
    notes: ''
  }
}

export default function TradingPlanner({
  userId,
  currency = 'PHP',
  trades = [],
  startingCapital = DEFAULT_CAPITAL,
  onStartingCapitalChange,
}) {
  const [initialStartingCapital] = useState(startingCapital)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [message, setMessage] = useState('')
  const [messageType, setMessageType] = useState('success')
  const [showDailyPlan, setShowDailyPlan] = useState(false)
  const [dailyTargetOverridden, setDailyTargetOverridden] = useState(false)
  const [progress, setProgress] = useState({})
  const [savingProgressDate, setSavingProgressDate] = useState('')

  const [plan, setPlan] = useState(() =>
    createDefaultPlan(initialStartingCapital)
  )

  useEffect(() => {
    let cancelled = false

    async function loadPlan() {
      try {
        const { data, error } = await supabase
          .from('trading_plans')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle()

        if (cancelled) return

        if (error) {
          setMessage(error.message)
          setMessageType('error')
        } else if (data) {
          const savedCurrency = data.currency === 'USD' ? 'USD' : 'PHP'
          const toUsd = value =>
            convertCurrency(Number(value) || 0, savedCurrency, 'USD')
          const savedPlan = {
            ...data,
            currency: 'USD',
            starting_balance: String(toUsd(data.starting_balance)),
            target_balance: String(toUsd(data.target_balance)),
            daily_profit_target: String(toUsd(data.daily_profit_target)),
            max_daily_loss: String(toUsd(data.max_daily_loss)),
            risk_per_trade: String(data.risk_per_trade),
            trading_days: Array.isArray(data.trading_days)
              ? data.trading_days
              : DEFAULT_TRADING_DAYS,
            session_start: data.session_start?.slice(0, 5) || '08:00',
            session_end: data.session_end?.slice(0, 5) || '17:00'
          }
          const loadedSessions = getPlannedSessions(
            savedPlan.start_date,
            savedPlan.target_date,
            savedPlan.trading_days
          )
          const loadedDifference = Math.max(
            0,
            Number(savedPlan.target_balance) -
              Number(savedPlan.starting_balance)
          )
          const loadedDailyTarget = loadedSessions.length > 0
            ? loadedDifference / loadedSessions.length
            : 0
          const hasCustomDailyTarget =
            Math.abs(
              Number(savedPlan.daily_profit_target) - loadedDailyTarget
            ) > 0.0001
          const currentStartingBalance = initialStartingCapital
          const currentDifference = Math.max(
            0,
            Number(savedPlan.target_balance) - currentStartingBalance
          )
          const currentDailyTarget = loadedSessions.length > 0
            ? currentDifference / loadedSessions.length
            : 0
          setPlan({
            ...savedPlan,
            starting_balance: String(currentStartingBalance),
            daily_profit_target: String(
              hasCustomDailyTarget
                ? savedPlan.daily_profit_target
                : currentDailyTarget
            ),
          })
          setDailyTargetOverridden(hasCustomDailyTarget)
          setShowDailyPlan(loadDailyPlanView(userId))
        } else {
          setDailyTargetOverridden(false)
          setShowDailyPlan(false)
        }

        try {
          const savedProgress = await loadProgress(
            userId,
            data
              ? getPlannedSessions(
                  data.start_date,
                  data.target_date,
                  Array.isArray(data.trading_days)
                    ? data.trading_days
                    : DEFAULT_TRADING_DAYS
                )
              : []
          )
          if (!cancelled) setProgress(savedProgress)
        } catch (progressError) {
          console.error('Unable to load daily plan progress:', progressError)
          if (!cancelled) {
            setMessage(
              progressError.message ||
                'Unable to load daily execution progress from the database.'
            )
            setMessageType('error')
          }
        }
      } catch (error) {
        if (!cancelled) {
          console.error('Unable to load trading plan:', error)
          setMessage(error.message || 'Unable to load your trading plan.')
          setMessageType('error')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    if (userId) loadPlan()

    return () => {
      cancelled = true
    }
  }, [
    userId,
    initialStartingCapital,
  ])

  function updateField(field, value) {
    setPlan(previous => ({
      ...previous,
      [field]: value
    }))

    if (
      ['starting_balance', 'target_balance', 'start_date', 'target_date']
        .includes(field) &&
      dailyTargetOverridden
    ) {
      setDailyTargetOverridden(false)
    }
  }

  function updateMoneyField(field, value) {
    updateField(
      field,
      value === ''
        ? ''
        : String(convertCurrency(Number(value), currency, 'USD'))
    )
  }

  function updateDailyTarget(value) {
    setDailyTargetOverridden(true)
    setPlan(previous => ({
      ...previous,
      daily_profit_target: value === ''
        ? ''
        : String(convertCurrency(Number(value), currency, 'USD')),
    }))
  }

  function toggleDay(day) {
    setPlan(previous => ({
      ...previous,
      trading_days: (previous.trading_days ?? []).includes(day)
        ? previous.trading_days.filter(item => item !== day)
        : [...previous.trading_days, day]
    }))
  }

  async function savePlan(event) {
    event.preventDefault()

    if (plan.target_date < plan.start_date) {
      setMessage('The target date must be on or after the start date.')
      setMessageType('error')
      return
    }

    if (!plan.trading_days.length) {
      setMessage('Select at least one trading day for your plan.')
      setMessageType('error')
      return
    }

    if (target <= starting) {
      setMessage('Target balance must be greater than starting balance.')
      setMessageType('error')
      return
    }

    if (dailyProfitTarget <= 0) {
      if (calculatedDailyProfitTarget <= 0) {
        setMessage('Set a higher target balance and a valid date range to calculate a daily profit target.')
      } else {
        setMessage('Daily profit target must be greater than zero.')
      }
      setMessageType('error')
      return
    }

    setSaving(true)
    setMessage('')
    setMessageType('success')

    const payload = {
      ...plan,
      user_id: userId,
      currency: 'USD',
      starting_balance: Number(plan.starting_balance),
      target_balance: Number(plan.target_balance),
      daily_profit_target: dailyTargetOverridden
        ? Number(plan.daily_profit_target)
        : calculatedDailyProfitTarget,
      max_daily_loss: maxDailyLossAmount,
      risk_per_trade: Number(plan.risk_per_trade)
    }

    try {
      const { error } = await supabase
        .from('trading_plans')
        .upsert(payload, { onConflict: 'user_id' })

      if (error) {
        if (error.message?.toLowerCase().includes('currency')) {
          throw new Error(
            'Run supabase/migrations/20261207005000_add_trading_plan_currency.sql in the Supabase SQL Editor, then save the plan again.'
          )
        }
        throw error
      }

      setShowDailyPlan(true)
      setPlan(previous => ({
        ...previous,
        daily_profit_target: String(dailyProfitTarget),
        max_daily_loss: String(maxDailyLossAmount),
      }))
      try {
        await onStartingCapitalChange(Number(plan.starting_balance))
      } catch (capitalError) {
        console.error('Unable to sync planner starting capital:', capitalError)
        setMessage(
          `Plan saved, but dashboard capital could not be synced: ${capitalError.message || 'Account update failed.'}`
        )
        setMessageType('error')
      }
      const dailyViewPreferenceSaved = saveDailyPlanView(userId, true)
      try {
        const savedProgress = await loadProgress(userId, plannedSessions)
        setProgress(savedProgress)
        setMessage(previousMessage =>
          previousMessage.startsWith('Plan saved, but dashboard capital')
            ? previousMessage
            : dailyViewPreferenceSaved
              ? 'Trading plan and daily execution days saved successfully.'
              : 'Plan saved, but the daily view preference could not be stored. The form may return after reloading.'
        )
        setMessageType(previousType =>
          previousType === 'error'
            ? 'error'
            : dailyViewPreferenceSaved
              ? 'success'
              : 'error'
        )
      } catch (progressError) {
        console.error('Unable to save daily execution days:', progressError)
        setMessage(
          `Plan saved, but daily execution days could not be synced: ${progressError.message || 'Database request failed.'}`
        )
        setMessageType('error')
      }
    } catch (error) {
      console.error('Unable to save trading plan:', error)
      setMessage(error.message || 'Unable to save your trading plan.')
      setMessageType('error')
    } finally {
      setSaving(false)
    }
  }

  async function toggleAchieved(dateKey) {
    if (savingProgressDate) return

    const achieved = !progress[dateKey]
    setSavingProgressDate(dateKey)
    try {
      const { error } = await supabase
        .from('trading_plan_daily_progress')
        .upsert(
          {
            user_id: userId,
            session_date: dateKey,
            achieved,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,session_date' }
        )

      if (error) throw error

      setProgress(previous => ({
        ...previous,
        [dateKey]: achieved,
      }))
      setMessage('')
    } catch (error) {
      console.error('Unable to save daily progress:', error)
      setMessage(error.message || 'Could not save your daily checkmark to the database.')
      setMessageType('error')
    } finally {
      setSavingProgressDate('')
    }
  }

  async function resetPlan() {
    if (!window.confirm(
      'This will permanently delete your saved trading plan and all daily execution records. Continue?'
    )) {
      return
    }

    setResetting(true)
    setMessage('')
    try {
      const { error } = await supabase.rpc('reset_trading_plan')
      if (error) throw error

      setPlan(createDefaultPlan(startingCapital))
      setProgress({})
      setDailyTargetOverridden(false)
      setShowDailyPlan(false)

      let localProgressCleared = true
      try {
        localStorage.removeItem(progressStorageKey(userId))
        localStorage.removeItem(dailyPlanViewKey(userId))
      } catch (storageError) {
        localProgressCleared = false
        console.error('Unable to clear local daily plan data:', storageError)
      }

      setMessage(
        localProgressCleared
          ? 'Trading plan and daily execution records deleted.'
          : 'Database records were deleted, but cached progress could not be cleared from this browser.'
      )
      setMessageType(localProgressCleared ? 'success' : 'error')
    } catch (error) {
      console.error('Unable to delete trading plan:', error)
      const errorMessage = error.message || ''
      setMessage(
        errorMessage.includes('public.reset_trading_plan')
          ? 'Reset is not installed in Supabase yet. Run supabase/migrations/20261206235500_reset_trading_plan.sql in the SQL Editor, then retry.'
          : errorMessage || 'Unable to delete the trading plan.'
      )
      setMessageType('error')
    } finally {
      setResetting(false)
    }
  }

  const money = value => formatMoney(Number(value) || 0, currency)
  const moneyInputValue = value => value === ''
    ? ''
    : Number(convertCurrency(Number(value), 'USD', currency).toFixed(2))

  const starting = Number(plan.starting_balance) || 0
  const target = Number(plan.target_balance) || 0
  const difference = Math.max(0, target - starting)

  const plannedSessions = getPlannedSessions(
    plan.start_date,
    plan.target_date,
    plan.trading_days ?? []
  )
  const calculatedDailyProfitTarget = plannedSessions.length > 0
    ? difference / plannedSessions.length
    : 0
  const dailyProfitTarget = dailyTargetOverridden
    ? Number(plan.daily_profit_target) || 0
    : calculatedDailyProfitTarget
  const dailyProfitTargetInput = dailyTargetOverridden
    ? plan.daily_profit_target
    : String(calculatedDailyProfitTarget)
  const displayedDailyProfitTargetInput =
    moneyInputValue(dailyProfitTargetInput)
  const riskPerTradeAmount = Number((
    starting * ((Number(plan.risk_per_trade) || 0) / 100)
  ).toFixed(2))
  const maxDailyLossAmount = riskPerTradeAmount
  const achievedSessions = plannedSessions.filter(
    session => progress[session.dateKey]
  ).length
  const actualByDate = trades.reduce((totals, trade) => {
    if (!trade.tradeDate) return totals
    totals[trade.tradeDate] =
      (totals[trade.tradeDate] ?? 0) + calculateTrade(trade).netPnL
    return totals
  }, {})
  if (loading) {
    return <div className="page-content">Loading trading plan...</div>
  }

  return (
    <div className="page-content trading-planner">
      <div className="page-header">
        <div>
          <div className="eyebrow"><CalendarDays size={14} /> PLAN YOUR EDGE</div>
          <h1>Trading Planner</h1>
          <p>
            {showDailyPlan
              ? 'Track each planned session and check off your daily target.'
              : 'Set your goals, trading days, and risk limits.'}
          </p>
        </div>
        {showDailyPlan && (
          <button
            type="button"
            className="secondary-button planner-reset-button"
            disabled={resetting || Boolean(savingProgressDate)}
            onClick={resetPlan}
          >
            <RotateCcw size={15} />
            {resetting ? 'Deleting...' : 'Reset'}
          </button>
        )}
      </div>

      <div className="planner-summary">
        <div className="planner-card">
          <Target />
          <span>Starting Balance</span>
          <h2>{money(starting)}</h2>
        </div>

        <div className="planner-card">
          <Target />
          <span>Target Balance</span>
          <h2>{money(target)}</h2>
        </div>

        <div className="planner-card">
          <CalendarDays />
          <span>Target Profit Needed</span>
          <h2>{money(difference)}</h2>
        </div>

        <div className="planner-card">
          <Clock />
          <span>Planned Sessions</span>
          <h2>{plannedSessions.length}</h2>
        </div>
      </div>

      {showDailyPlan && message && (
        <p
          className={messageType === 'error' ? 'planner-message-error' : ''}
          role="status"
        >
          {message}
        </p>
      )}

      {!showDailyPlan && (
      <form onSubmit={savePlan}>
        <section className="planner-section">
          <h2><Target size={20} /> Financial Goals</h2>

          <label>Plan Name</label>
          <input
            value={plan.plan_name}
            onChange={e => updateField('plan_name', e.target.value)}
            required
          />

          <div className="planner-grid">
            <div>
              <label>Starting Balance ({currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                value={moneyInputValue(plan.starting_balance)}
                onChange={e => updateMoneyField('starting_balance', e.target.value)}
                required
              />
            </div>

            <div>
              <label>Target Balance ({currency})</label>
              <input
                type="number"
                min="0"
                step="any"
                value={moneyInputValue(plan.target_balance)}
                onChange={e => updateMoneyField('target_balance', e.target.value)}
                required
              />
            </div>

            <div>
              <label>Start Date</label>
              <input
                type="date"
                value={plan.start_date}
                onChange={e => updateField('start_date', e.target.value)}
                required
              />
            </div>

            <div>
              <label>Target Date</label>
              <input
                type="date"
                value={plan.target_date}
                onChange={e => updateField('target_date', e.target.value)}
                required
              />
            </div>

            <div>
              <label>
                Daily Profit Target ({currency})
                <span className="planner-auto-badge">
                  {dailyTargetOverridden ? 'Manual override' : 'Auto-calculated'}
                </span>
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                value={displayedDailyProfitTargetInput}
                onChange={e => updateDailyTarget(e.target.value)}
                required
              />
              <small className="planner-field-note planner-helper-formula">
                {dailyTargetOverridden
                  ? `Auto baseline: (${money(target)} − ${money(starting)}) ÷ ${plannedSessions.length} days = ${money(calculatedDailyProfitTarget)}`
                  : plannedSessions.length
                    ? `(${money(target)} − ${money(starting)}) ÷ ${plannedSessions.length} days`
                    : 'Set a valid start and target date to calculate this value.'}
              </small>
            </div>
          </div>
        </section>

        <section className="planner-section">
          <h2><CalendarDays size={20} /> Trading Schedule</h2>

          <label>Trading Days</label>
          <div className="trading-days">
            {DAYS.map(day => (
              <button
                key={day}
                type="button"
                className={
                  plan.trading_days.includes(day) ? 'selected' : ''
                }
                onClick={() => toggleDay(day)}
              >
                {day.slice(0, 3)}
              </button>
            ))}
          </div>
          <p className="planner-helper">
            Every calendar day from your start date through your target date is included. Selected weekdays mark your preferred trading schedule.
          </p>

          <div className="planner-grid">
            <div>
              <label>Session Start</label>
              <input
                type="time"
                value={plan.session_start}
                onChange={e => updateField('session_start', e.target.value)}
                required
              />
            </div>

            <div>
              <label>Session End</label>
              <input
                type="time"
                value={plan.session_end}
                onChange={e => updateField('session_end', e.target.value)}
                required
              />
            </div>
          </div>
        </section>

        <section className="planner-section">
          <h2><ShieldCheck size={20} /> Risk Management</h2>

          <div className="planner-grid">
            <div>
              <label>
                Maximum Daily Loss ({currency})
                <span className="planner-auto-badge">Auto-calculated</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={moneyInputValue(String(maxDailyLossAmount))}
                readOnly
              />
              <small className="planner-field-note planner-helper-formula">
                {`${money(starting)} × ${Number(plan.risk_per_trade) || 0}% = ${money(maxDailyLossAmount)}; equal to one risk-per-trade amount.`}
              </small>
            </div>

            <div>
              <label>Risk Per Trade (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                step="0.1"
                value={plan.risk_per_trade}
                onChange={e => updateField('risk_per_trade', e.target.value)}
                required
              />
              <small className="planner-field-note">
                {money(riskPerTradeAmount)} calculated risk per trade
              </small>
            </div>
          </div>
        </section>

        <section className="planner-section">
          <h2>Notes</h2>
          <textarea
            rows="4"
            value={plan.notes || ''}
            onChange={e => updateField('notes', e.target.value)}
            placeholder="Write your trading rules and reminders..."
          />
        </section>

        <div className="planner-footer">
          {message && <p className={messageType === 'error' ? 'planner-message-error' : ''} role="status">{message}</p>}

          <button type="submit" disabled={saving}>
            <Save size={18} />
            {saving ? 'Saving...' : 'Save Trading Plan'}
          </button>
        </div>
      </form>
      )}

      {showDailyPlan && (
      <section className="planner-section daily-plan-section">
        <div className="daily-plan-heading">
          <div>
            <div className="eyebrow"><CalendarDays size={14} /> DAILY EXECUTION PLAN</div>
            <h2>Daily profit checkpoints</h2>
            <p>
              {`Day 1 through Day ${plannedSessions.length || 0} · ${money(dailyProfitTarget)} target per calendar day`}
            </p>
          </div>
          {plannedSessions.length > 0 && (
            <div className="daily-plan-progress">
              <strong>{achievedSessions}<span> / {plannedSessions.length}</span></strong>
              <small>days achieved</small>
            </div>
          )}
        </div>

        {plannedSessions.length > 0 ? (
          <div className="daily-session-list">
            {plannedSessions.map(session => {
              const achieved = Boolean(progress[session.dateKey])
              const actual = actualByDate[session.dateKey] ?? 0
              const targetMet = actual >= dailyProfitTarget
              const formattedDate = new Intl.DateTimeFormat(undefined, {
                weekday: 'long',
                month: 'short',
                day: 'numeric',
              }).format(new Date(`${session.dateKey}T12:00:00`))

              return (
                <article
                  className={`daily-session-row ${achieved ? 'is-achieved' : ''}`}
                  key={session.dateKey}
                >
                  <div className="daily-session-day">
                    <span>DAY {session.dayNumber}</span>
                    <div>
                      <strong>{formattedDate}</strong>
                      <small>
                        {session.weekday} · {session.isTradingDay
                          ? `${plan.session_start}–${plan.session_end}`
                          : 'Outside preferred schedule'}
                      </small>
                    </div>
                  </div>

                  <div className="daily-session-target">
                    <span>Daily target</span>
                    <strong>{money(dailyProfitTarget)}</strong>
                  </div>

                  <div className="daily-session-actual">
                    <span>Recorded P&L</span>
                    <strong className={actual >= 0 ? 'positive' : 'negative'}>
                      {formatMoney(actual, currency)}
                    </strong>
                    <small className={targetMet ? 'target-met' : ''}>
                      {targetMet ? 'Target met in journal' : 'From journal trades'}
                    </small>
                  </div>

                  <button
                    className={`daily-achieved-button ${achieved ? 'checked' : ''}`}
                    type="button"
                    disabled={Boolean(savingProgressDate)}
                    aria-pressed={achieved}
                    aria-label={`${achieved ? 'Unmark' : 'Mark'} Day ${session.dayNumber} as achieved`}
                    onClick={() => toggleAchieved(session.dateKey)}
                  >
                    {achieved ? <CircleCheck size={18} /> : <Check size={18} />}
                    <span>
                      {savingProgressDate === session.dateKey
                        ? 'Saving...'
                        : achieved
                          ? 'Achieved'
                          : 'Mark achieved'}
                    </span>
                  </button>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="daily-plan-empty">
            <CalendarDays size={22} />
            <p>No planned trading sessions fall within this date range. Update your dates or selected trading days, then save the plan.</p>
          </div>
        )}
      </section>
      )}
    </div>
  )
}
