
import { useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  BookOpen,
} from 'lucide-react'

import TradeForm from '../components/TradeForm'
import {
  calculateTrade,
  formatMoney,
} from '../util/trading'
import { supabase } from '../lib/supabase'

export default function TradeJournal({
  trades,
  setTrades,
  currency,
  userId,
}) {
  const [showForm, setShowForm] = useState(false)
  const [editingTrade, setEditingTrade] = useState(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('ALL')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const filteredTrades = useMemo(() => {
    return [...trades]
      .filter(trade => {
        const symbol = String(trade.symbol ?? trade.pair ?? '')
        const tradeType = trade.tradeType ?? 'SPOT'

        const matchesSearch = symbol
          .toLowerCase()
          .includes(search.toLowerCase())

        const matchesFilter =
          filter === 'ALL' || tradeType === filter

        return matchesSearch && matchesFilter
      })
      .sort((a, b) =>
        String(b.tradeDate ?? '').localeCompare(
          String(a.tradeDate ?? '')
        )
      )
  }, [trades, search, filter])

  const saveTrade = async (tradeData) => {
    if (!userId) {
      setError('You must be logged in to save a trade.')
      return
    }

    setSaving(true)
    setError('')

    const databaseTrade = {
      user_id: userId,
      trade_type: tradeData.tradeType,
      direction: tradeData.direction ?? 'LONG',
      pair: tradeData.pair ?? tradeData.symbol,
      entry_price: Number(tradeData.entryPrice),
      exit_price: Number(tradeData.exitPrice),
      quantity: Number(tradeData.quantity),
      leverage: Number(tradeData.leverage ?? 1),
      fees: Number(tradeData.fees ?? 0),
      trade_date: tradeData.tradeDate,
      notes: tradeData.notes ?? '',
    }

    try {
      if (editingTrade) {
        const { data, error: updateError } = await supabase
          .from('trades')
          .update(databaseTrade)
          .eq('id', editingTrade.id)
          .eq('user_id', userId)
          .select()
          .single()

        if (updateError) throw updateError

        const updatedTrade = {
          id: data.id,
          userId: data.user_id,
          tradeType: data.trade_type,
          direction: data.direction,
          pair: data.pair,
          symbol: data.pair,
          entryPrice: Number(data.entry_price),
          exitPrice: Number(data.exit_price),
          quantity: Number(data.quantity),
          leverage: Number(data.leverage),
          fees: Number(data.fees),
          tradeDate: data.trade_date,
          notes: data.notes ?? '',
          createdAt: data.created_at,
        }

        setTrades(previous =>
          previous.map(trade =>
            trade.id === editingTrade.id
              ? updatedTrade
              : trade
          )
        )
      } else {
        const { data, error: insertError } = await supabase
          .from('trades')
          .insert(databaseTrade)
          .select()
          .single()

        if (insertError) throw insertError

        const newTrade = {
          id: data.id,
          userId: data.user_id,
          tradeType: data.trade_type,
          direction: data.direction,
          pair: data.pair,
          symbol: data.pair,
          entryPrice: Number(data.entry_price),
          exitPrice: Number(data.exit_price),
          quantity: Number(data.quantity),
          leverage: Number(data.leverage),
          fees: Number(data.fees),
          tradeDate: data.trade_date,
          notes: data.notes ?? '',
          createdAt: data.created_at,
        }

        setTrades(previous => [newTrade, ...previous])
      }

      setShowForm(false)
      setEditingTrade(null)
    } catch (err) {
      console.error('Save trade error:', err)
      setError(err.message || 'Unable to save trade.')
    } finally {
      setSaving(false)
    }
  }

  const deleteTrade = async (id) => {
    if (!window.confirm('Are you sure you want to delete this trade?')) {
      return
    }

    setError('')

    const { error: deleteError } = await supabase
      .from('trades')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)

    if (deleteError) {
      console.error('Delete trade error:', deleteError)
      setError(deleteError.message)
      return
    }

    setTrades(previous =>
      previous.filter(trade => trade.id !== id)
    )
  }

  const editTrade = (trade) => {
    setEditingTrade(trade)
    setShowForm(true)
  }

  const openForm = () => {
    setEditingTrade(null)
    setShowForm(true)
  }

  const totalPnL = trades.reduce(
    (sum, trade) => sum + calculateTrade(trade).netPnL,
    0
  )

  return (
    <div className="dashboard">

      <div className="page-heading">
        <div>
          <h1>Trade Journal</h1>
          <p>Record and manage your completed crypto trades.</p>
        </div>

        <button
          className="primary-button"
          onClick={openForm}
          disabled={saving}
        >
          <Plus size={18} />
          Add New Trade
        </button>
      </div>

      {error && (
        <div className="form-error">
          {error}
        </div>
      )}

      <div className="journal-summary">

        <div className="stat-card">
          <span className="summary-label">Total Recorded Trades</span>
          <h2>{trades.length}</h2>
          <p>All trading activities</p>
        </div>

        <div className="stat-card">
          <span className="summary-label">Net Profit / Loss</span>
          <h2 className={totalPnL >= 0 ? 'positive' : 'negative'}>
            {formatMoney(totalPnL, currency)}
          </h2>
          <p>After trading fees</p>
        </div>

        <div className="stat-card">
          <span className="summary-label">Spot Trades</span>
          <h2>
            {trades.filter(
              t => (t.tradeType ?? 'SPOT') === 'SPOT'
            ).length}
          </h2>
          <p>Spot transactions</p>
        </div>

        <div className="stat-card">
          <span className="summary-label">Futures Trades</span>
          <h2>
            {trades.filter(t => t.tradeType === 'FUTURES').length}
          </h2>
          <p>Long and Short positions</p>
        </div>

      </div>

      <div className="panel journal-panel">

        <div className="journal-toolbar">

          <div className="search-box">
            <Search size={18} />
            <input
              placeholder="Search cryptocurrency..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>

          <select
            className="filter-select"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="ALL">All Trades</option>
            <option value="SPOT">Spot Only</option>
            <option value="FUTURES">Futures Only</option>
          </select>

        </div>

        <div className="table-scroll">
          <table className="trade-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Pair</th>
                <th>Type</th>
                <th>Direction</th>
                <th>Entry ({currency})</th>
                <th>Exit ({currency})</th>
                <th>Quantity</th>
                <th>Net P&L</th>
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredTrades.map(trade => {
                const result = calculateTrade(trade)

                return (
                  <tr key={trade.id}>
                    <td>{trade.tradeDate || '—'}</td>

                    <td>
                      <strong>
                        {trade.symbol || trade.pair || '—'}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`trade-type ${
                          (trade.tradeType ?? 'SPOT').toLowerCase()
                        }`}
                      >
                        {trade.tradeType ?? 'SPOT'}
                      </span>
                    </td>

                    <td>
                      <span
                        className={
                          (trade.direction ?? 'LONG') === 'LONG'
                            ? 'positive'
                            : 'negative'
                        }
                      >
                        {trade.direction ?? 'LONG'}
                      </span>
                    </td>

                    <td>
                      {formatMoney(Number(trade.entryPrice), currency, 6)}
                    </td>

                    <td>
                      {formatMoney(Number(trade.exitPrice), currency, 6)}
                    </td>

                    <td>{trade.quantity}</td>

                    <td>
                      <strong
                        className={
                          result.netPnL >= 0 ? 'positive' : 'negative'
                        }
                      >
                        {result.netPnL >= 0
                          ? <ArrowUpRight size={14} />
                          : <ArrowDownRight size={14} />}
                        {formatMoney(result.netPnL, currency)}
                      </strong>
                    </td>

                    <td>
                      <div className="action-buttons">
                        <button
                          className="edit-button"
                          title="Edit trade"
                          onClick={() => editTrade(trade)}
                          disabled={saving}
                        >
                          <Pencil size={16} />
                        </button>

                        <button
                          className="delete-button"
                          title="Delete trade"
                          onClick={() => deleteTrade(trade.id)}
                          disabled={saving}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filteredTrades.length === 0 && (
                <tr>
                  <td colSpan="9">
                    <div className="journal-empty">
                      <BookOpen size={35} />
                      <h3>No trades found</h3>
                      <p>Add a trade or change your search filters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="table-footer">
          Showing {filteredTrades.length} of {trades.length} trades
        </div>

      </div>

      {showForm && (
        <TradeForm
          editingTrade={editingTrade}
          currency={currency}
          onSave={saveTrade}
          onClose={() => {
            if (!saving) {
              setShowForm(false)
              setEditingTrade(null)
            }
          }}
        />
      )}

    </div>
  )
}
