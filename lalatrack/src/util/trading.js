
export const PHP_PER_USD = 58.5;

export const DEFAULT_CAPITAL = 1000 / PHP_PER_USD;

export function convertCurrency(value, fromCurrency, toCurrency) {
  const amount = Number(value);
  const amountInUsd =
    fromCurrency === "PHP" ? amount / PHP_PER_USD : amount;

  return toCurrency === "PHP"
    ? amountInUsd * PHP_PER_USD
    : amountInUsd;
}

export function calculateTrade(trade) {
  const entry = Number(trade.entryPrice) || 0;
  const exit = Number(trade.exitPrice) || 0;
  const quantity = Number(trade.quantity) || 0;
  const fees = Number(trade.fees) || 0;
  const leverage = Number(trade.leverage) || 1;

  const difference =
    trade.direction === "SHORT"
      ? entry - exit
      : exit - entry;

  const grossPnL = difference * quantity;
  const netPnL = grossPnL - fees;

  const margin =
    trade.tradeType === "FUTURES"
      ? (entry * quantity) / leverage
      : entry * quantity;

  const returnOnMargin =
    margin > 0 ? (netPnL / margin) * 100 : 0;

  return {
    grossPnL,
    netPnL,
    margin,
    returnOnMargin,
    isWinning: netPnL > 0,
    isLosing: netPnL < 0,
  };
}

export function calculateStatistics(trades, startingCapital = DEFAULT_CAPITAL) {
  const results = trades.map((trade) => ({
    ...trade,
    ...calculateTrade(trade),
  }));

  const totalPnL = results.reduce(
    (sum, trade) => sum + trade.netPnL,
    0
  );

  const winningTrades = results.filter(
    (trade) => trade.netPnL > 0
  ).length;

  const losingTrades = results.filter(
    (trade) => trade.netPnL < 0
  ).length;

  const totalTrades = results.length;

  const winRate =
    totalTrades > 0
      ? (winningTrades / totalTrades) * 100
      : 0;

  return {
    results,
    totalPnL,
    winningTrades,
    losingTrades,
    totalTrades,
    winRate,
    balance: startingCapital + totalPnL,
  };
}

export function formatMoney(
  value,
  currency = "PHP",
  maximumFractionDigits = 2
) {
  const amount = convertCurrency(value, "USD", currency);

  return new Intl.NumberFormat(
    currency === "PHP" ? "en-PH" : "en-US",
    {
      style: "currency",
      currency,
      maximumFractionDigits,
    }
  ).format(amount);
}
