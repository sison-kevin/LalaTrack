
import { useState } from "react";
import { X, Save } from "lucide-react";
import { convertCurrency } from "../util/trading";

const initialForm = {
  tradeType: "SPOT",
  direction: "LONG",
  pair: "BTCUSDT",
  entryPrice: "",
  exitPrice: "",
  quantity: "",
  leverage: "1",
  fees: "0",
  tradeDate: new Date().toISOString().split("T")[0],
  notes: "",
};

function createFormState(editingTrade) {
  if (!editingTrade) {
    return { ...initialForm };
  }

  return {
    ...initialForm,
    ...editingTrade,
    pair: editingTrade.symbol ?? editingTrade.pair ?? initialForm.pair,
    entryPrice: String(editingTrade.entryPrice ?? ""),
    exitPrice: String(editingTrade.exitPrice ?? ""),
    quantity: String(editingTrade.quantity ?? ""),
    leverage: String(editingTrade.leverage ?? 1),
    fees: String(editingTrade.fees ?? 0),
  };
}

export default function TradeForm({
  onSave,
  onClose,
  editingTrade = null,
  currency = "PHP",
}) {
  const [form, setForm] = useState(() => createFormState(editingTrade));
  const [error, setError] = useState("");

  function handleChange(event) {
    const { name, value } = event.target;
    const storedValue =
      ["entryPrice", "exitPrice", "fees"].includes(name) && value !== ""
        ? String(convertCurrency(Number(value), currency, "USD"))
        : value;

    setForm((previous) => ({
      ...previous,
      [name]: storedValue,
    }));

    setError("");
  }

  function handleSubmit(event) {
    event.preventDefault();

    const entry = Number(form.entryPrice);
    const exit = Number(form.exitPrice);
    const quantity = Number(form.quantity);
    const fees = Number(form.fees);
    const leverage = Number(form.leverage);

    if (!form.pair.trim()) {
      setError("Please enter a trading pair.");
      return;
    }

    if (entry <= 0 || exit <= 0 || quantity <= 0) {
      setError("Entry price, exit price, and quantity must be greater than zero.");
      return;
    }

    if (fees < 0 || !Number.isFinite(fees)) {
      setError("Fees cannot be negative.");
      return;
    }

    if (
      form.tradeType === "FUTURES" &&
      (!Number.isInteger(leverage) || leverage < 1 || leverage > 125)
    ) {
      setError("Leverage must be a whole number between 1x and 125x.");
      return;
    }

    if (!form.tradeDate) {
      setError("Please select a trade date.");
      return;
    }

    const { pair, ...tradeData } = form;

    onSave({
      ...tradeData,
      symbol: pair.trim().toUpperCase(),
      entryPrice: entry,
      exitPrice: exit,
      quantity,
      fees,
      leverage: form.tradeType === "FUTURES" ? leverage : 1,
      direction:
        form.tradeType === "SPOT" ? "LONG" : form.direction,
    });
  }

  function displayMoney(value) {
    return value === "" ? "" : convertCurrency(Number(value), "USD", currency);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="trade-form-modal"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="trade-form-header">
          <div>
            <h2>{editingTrade ? "Edit Trade" : "Add New Trade"}</h2>
            <p>Enter the details of your completed trade.</p>
          </div>

          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close form"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="trade-form-body">
            <div className="form-group">
              <label>Trading Type</label>
              <select
                name="tradeType"
                value={form.tradeType}
                onChange={handleChange}
              >
                <option value="SPOT">Spot</option>
                <option value="FUTURES">Futures</option>
              </select>
            </div>

            {form.tradeType === "FUTURES" && (
              <div className="form-group">
                <label>Direction</label>
                <select
                  name="direction"
                  value={form.direction}
                  onChange={handleChange}
                >
                  <option value="LONG">Long</option>
                  <option value="SHORT">Short</option>
                </select>
              </div>
            )}

            <div className="form-group">
              <label>Trading Pair</label>
              <input
                name="pair"
                value={form.pair}
                onChange={handleChange}
                placeholder="Example: BTCUSDT"
                required
              />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Entry Price ({currency})</label>
                <input
                  type="number"
                  name="entryPrice"
                  value={displayMoney(form.entryPrice)}
                  onChange={handleChange}
                  placeholder="0.00"
                  min="0"
                  step="any"
                  required
                />
              </div>

              <div className="form-group">
                <label>Exit Price ({currency})</label>
                <input
                  type="number"
                  name="exitPrice"
                  value={displayMoney(form.exitPrice)}
                  onChange={handleChange}
                  placeholder="0.00"
                  min="0"
                  step="any"
                  required
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Quantity</label>
                <input
                  type="number"
                  name="quantity"
                  value={form.quantity}
                  onChange={handleChange}
                  placeholder="0.000"
                  min="0"
                  step="any"
                  required
                />
              </div>

              {form.tradeType === "FUTURES" && (
                <div className="form-group">
                  <label>Leverage</label>
                  <select
                    name="leverage"
                    value={form.leverage}
                    onChange={handleChange}
                  >
                    {[1, 2, 3, 5, 10, 20, 25, 50, 75, 100, 125].map(
                      (value) => (
                        <option key={value} value={value}>
                          {value}x
                        </option>
                      )
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Total Fees ({currency})</label>
                <input
                  type="number"
                  name="fees"
                  value={displayMoney(form.fees)}
                  onChange={handleChange}
                  placeholder="0.00"
                  min="0"
                  step="any"
                />
              </div>

              <div className="form-group">
                <label>Trade Date</label>
                <input
                  type="date"
                  name="tradeDate"
                  value={form.tradeDate}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label>Notes (Optional)</label>
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                placeholder="Describe your trade strategy or observations..."
                rows="3"
              />
            </div>

            {error && <p className="form-error">{error}</p>}
          </div>

          <div className="trade-form-footer">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
            >
              Cancel
            </button>

            <button type="submit" className="primary-button">
              <Save size={16} />
              {editingTrade ? "Update Trade" : "Save Trade"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
