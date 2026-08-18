// ============================================================
// NEXORA FOREX — Currency Helper
// ============================================================
// Mapeia o código de moeda devolvido pela Deriv (currency, ex:
// "USD", "EUR", "GBP") para o símbolo a mostrar na UI. Usa-se em
// qualquer componente que hoje tem "$" escrito à mão — BalanceCard,
// e qualquer futuro componente que mostre stake/lucro/saldo.
//
// A Deriv também suporta moedas cripto (BTC, ETH, USDT, etc.) —
// para essas, mostramos o próprio código em vez de inventar um
// símbolo, para não gerar confusão.
// ============================================================

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  AUD: 'A$',
  CAD: 'C$',
}

/**
 * Devolve o símbolo a mostrar para uma dada moeda. Para moedas sem
 * símbolo mapeado (ex: criptomoedas), devolve o próprio código
 * seguido de espaço, para o valor ficar legível (ex: "BTC 0.0021").
 */
export function currencySymbol(currency: string | undefined | null): string {
  if (!currency) return '$'
  return CURRENCY_SYMBOLS[currency.toUpperCase()] ?? `${currency.toUpperCase()} `
}

/**
 * Formata um valor monetário com o símbolo certo da moeda.
 * Ex: formatMoney(10092.59, 'EUR') → "€ 10092.59"
 */
export function formatMoney(value: number, currency: string | undefined | null, decimals = 2): string {
  return `${currencySymbol(currency)} ${value.toFixed(decimals)}`
}
