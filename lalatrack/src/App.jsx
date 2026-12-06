import { lazy, Suspense, useEffect, useState } from 'react'
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  History,
  Settings,
  Menu,
  LogOut,
} from 'lucide-react'

import Dashboard from './pages/Dashboard'
import Auth from './components/Auth'
import BrandIcon from './components/BrandIcon'
import { getBrandIconDataUri } from './util/brandIcon'
import { convertCurrency, DEFAULT_CAPITAL } from './util/trading'
import { supabase } from './lib/supabase'

const TradeJournal = lazy(() => import('./pages/TradeJournal'))
const TradingPlanner = lazy(() => import('./pages/TradingPlanner'))
const Analytics = lazy(() => import('./pages/Analytics'))
const TradingHistory = lazy(() => import('./pages/TradingHistory'))
const SettingsPage = lazy(() => import('./pages/Settings'))

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Trade Journal', icon: BookOpen },
  { name: 'Trading Planner', icon: CalendarDays },
  { name: 'Analytics', icon: ChartNoAxesCombined },
  { name: 'Trading History', icon: History },
]

function loadCurrencyPreference() {
  try {
    const savedCurrency = localStorage.getItem('tradetrack_currency')
    return savedCurrency === 'PHP' || savedCurrency === 'USD'
      ? savedCurrency
      : 'PHP'
  } catch (error) {
    console.error('Unable to load currency preference:', error)
    return 'PHP'
  }
}

function loadThemePreference() {
  try {
    const savedTheme = localStorage.getItem('lalatrack_theme')
    return ['terminal', 'midnight', 'light', 'brown', 'pink'].includes(savedTheme)
      ? savedTheme
      : 'terminal'
  } catch (error) {
    console.error('Unable to load theme preference:', error)
    return 'terminal'
  }
}

function mapDatabaseTrade(trade) {
  return {
    id: trade.id,
    userId: trade.user_id,
    tradeType: trade.trade_type,
    direction: trade.direction,
    pair: trade.pair,
    symbol: trade.pair,
    entryPrice: Number(trade.entry_price),
    exitPrice: Number(trade.exit_price),
    quantity: Number(trade.quantity),
    leverage: Number(trade.leverage),
    fees: Number(trade.fees),
    tradeDate: trade.trade_date,
    notes: trade.notes ?? '',
    createdAt: trade.created_at,
  }
}

export default function App() {
  const [activePage, setActivePage] = useState('Dashboard')
  const [mobileMenu, setMobileMenu] = useState(false)
  const [currency, setCurrency] = useState(loadCurrencyPreference)
  const [theme, setTheme] = useState(loadThemePreference)

  const [session, setSession] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [legacyCapital, setLegacyCapital] = useState({
    userId: null,
    amount: null,
    error: '',
  })

  const [trades, setTrades] = useState([])
  const [tradesLoading, setTradesLoading] = useState(false)
  const [tradesError, setTradesError] = useState('')
  const userId = session?.user?.id
  const savedCapital = Number(
    session?.user?.user_metadata?.starting_capital_usd
  )
  const hasSavedCapital = Number.isFinite(savedCapital) && savedCapital > 0
  const hasLoadedLegacyCapital = Boolean(
    userId && legacyCapital.userId === userId
  )
  const startingCapital = hasSavedCapital
    ? savedCapital
    : hasLoadedLegacyCapital &&
        Number.isFinite(legacyCapital.amount) &&
        legacyCapital.amount > 0
      ? legacyCapital.amount
      : DEFAULT_CAPITAL
  const startingCapitalLoading = Boolean(
    userId && !hasSavedCapital && !hasLoadedLegacyCapital
  )
  const startingCapitalError = hasLoadedLegacyCapital
    ? legacyCapital.error
    : ''

  function changeCurrency(value) {
    setCurrency(value)

    try {
      localStorage.setItem('tradetrack_currency', value)
    } catch (error) {
      console.error('Unable to save currency preference:', error)
    }
  }

  function changeTheme(value) {
    const nextTheme = ['terminal', 'midnight', 'light', 'brown', 'pink'].includes(value)
      ? value
      : 'terminal'
    setTheme(nextTheme)

    try {
      localStorage.setItem('lalatrack_theme', nextTheme)
    } catch (error) {
      console.error('Unable to save theme preference:', error)
    }
  }

  async function saveStartingCapital(value) {
    const amount = Number(value)
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Starting capital must be greater than zero.')
    }

    if (!session?.user) {
      throw new Error('Sign in before saving your starting capital.')
    }

    const { data, error } = await supabase.auth.updateUser({
      data: {
        ...session.user.user_metadata,
        starting_capital_usd: amount,
      },
    })

    if (error) throw error
    if (!data?.user) {
      throw new Error('The updated account capital was not returned by Supabase.')
    }

    setSession(currentSession =>
      currentSession
        ? { ...currentSession, user: data.user }
        : currentSession
    )
  }

  useEffect(() => {
    const root = document.documentElement
    const baseTheme = theme === 'brown' || theme === 'pink' ? 'light' : theme
    root.dataset.theme = baseTheme
    root.dataset.palette = theme
    const favicon = document.querySelector('link[rel="icon"]')
    if (favicon) favicon.href = getBrandIconDataUri(theme)
  }, [theme])

  useEffect(() => {
    let cancelled = false
    if (!userId || hasSavedCapital) return

    async function loadLegacyStartingCapital() {
      const { data, error } = await supabase
        .from('trading_plans')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle()

      if (cancelled) return

      if (error) {
        console.error('Unable to load saved starting capital:', error.message)
        setLegacyCapital({ userId, amount: null, error: error.message })
      } else {
        const savedCurrency = data?.currency === 'USD' ? 'USD' : 'PHP'
        const capitalInUsd = convertCurrency(
          Number(data?.starting_balance),
          savedCurrency,
          'USD'
        )
        setLegacyCapital({
          userId,
          amount: Number.isFinite(capitalInUsd) && capitalInUsd > 0
            ? capitalInUsd
            : null,
          error: '',
        })
      }
    }

    loadLegacyStartingCapital()

    return () => {
      cancelled = true
    }
  }, [
    userId,
    hasSavedCapital,
  ])

  // Check the current login session and listen for login/logout changes.
  useEffect(() => {
    let mounted = true

    async function loadSession() {
      const { data, error } = await supabase.auth.getSession()

      if (!mounted) return

      if (error) {
        console.error('Session error:', error.message)
      }

      setSession(data?.session ?? null)
      setAuthLoading(false)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // Load only the signed-in user's trades.
  useEffect(() => {
    let cancelled = false

    async function loadTrades() {
      if (!session?.user?.id) {
        setTrades([])
        setTradesLoading(false)
        return
      }

      setTradesLoading(true)
      setTradesError('')

      const { data, error } = await supabase
        .from('trades')
        .select('*')
        .order('trade_date', { ascending: false })

      if (cancelled) return

      if (error) {
        console.error('Unable to load trades:', error.message)
        setTradesError(error.message)
        setTrades([])
      } else {
        setTrades(data.map(mapDatabaseTrade))
      }

      setTradesLoading(false)
    }

    loadTrades()

    return () => {
      cancelled = true
    }
  }, [session?.user?.id])

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()

    if (error) {
      alert(error.message)
    } else {
      setTrades([])
      setActivePage('Dashboard')
    }
  }

  if (authLoading) {
    return (
      <div className="auth-page">
        <p>Checking your LalaTrack session...</p>
      </div>
    )
  }

  if (!session) {
    return <Auth theme={theme} />
  }

  return (
    <div className="app-container">

      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>

        <div className="brand">
          <div className="brand-icon">
            <BrandIcon theme={theme} />
          </div>

          <div>
            <h2>LalaTrack</h2>
            <span>TRADING MANAGEMENT</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(item => {
            const Icon = item.icon

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? 'active' : ''
                }`}
                onClick={() => {
                  setActivePage(item.name)
                  setMobileMenu(false)
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">

          <button
            className={`nav-item ${
              activePage === 'Settings' ? 'active' : ''
            }`}
            onClick={() => {
              setActivePage('Settings')
              setMobileMenu(false)
            }}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="profile">
            <div className="avatar">
              {(session.user.email?.[0] ?? 'T').toUpperCase()}
            </div>

            <div>
              <strong>{session.user.email}</strong>
              <span>Trader</span>
            </div>

            <button
              className="icon-button"
              onClick={handleLogout}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>

        </div>
      </aside>

      <main className="main-content">

        <header className="topbar">

          <button
            className="mobile-menu"
            onClick={() => setMobileMenu(!mobileMenu)}
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            <span>Workspace</span>
            <span>/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">

            <div className="topbar-market-status">
              <span className="status-dot" />
              <span>Workspace active</span>
            </div>

            <div className="currency-control">
              <select
                value={currency}
                onChange={e => changeCurrency(e.target.value)}
                aria-label="Display currency"
              >
                <option value="PHP">PHP (₱)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="topbar-avatar">
              {(session.user.email?.[0] ?? 'T').toUpperCase()}
            </div>

          </div>
        </header>

        {tradesError && (
          <div className="form-error">
            Could not load your trades: {tradesError}
          </div>
        )}

        {(tradesLoading || startingCapitalLoading) && (
          <div className="page-loading">
            <span className="loading-spinner" />
            <span>Loading your workspace...</span>
          </div>
        )}

        {startingCapitalError && (
          <div className="form-error" role="alert">
            Could not load your saved starting capital: {startingCapitalError}
          </div>
        )}

        <Suspense
          fallback={(
            <div className="page-loading">
              <span className="loading-spinner" />
              <span>Opening workspace...</span>
            </div>
          )}
        >
        {!tradesLoading && !startingCapitalLoading && activePage === 'Dashboard' && (
          <Dashboard
            currency={currency}
            trades={trades}
            startingCapital={startingCapital}
            onStartingCapitalChange={saveStartingCapital}
            onNavigate={setActivePage}
          />
        )}

        {!tradesLoading && activePage === 'Trade Journal' && (
          <TradeJournal
            trades={trades}
            setTrades={setTrades}
            currency={currency}
            userId={session.user.id}
          />
        )}

        {!startingCapitalLoading && activePage === 'Trading Planner' && (
          <TradingPlanner
            userId={session.user.id}
            currency={currency}
            trades={trades}
            startingCapital={startingCapital}
            onStartingCapitalChange={saveStartingCapital}
          />
        )}

        {!tradesLoading && activePage === 'Analytics' && (
          <Analytics trades={trades} currency={currency} />
        )}

        {!tradesLoading && activePage === 'Trading History' && (
          <TradingHistory trades={trades} currency={currency} />
        )}

        {activePage === 'Settings' && (
          <SettingsPage
            currency={currency}
            onCurrencyChange={changeCurrency}
            theme={theme}
            onThemeChange={changeTheme}
            session={session}
            onLogout={handleLogout}
          />
        )}
        </Suspense>

      </main>
    </div>
  )
}
