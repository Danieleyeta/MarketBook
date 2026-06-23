// ============================================================
// MarketBook — Currency Formatting Utilities
// ============================================================

/**
 * Format a number as Nigerian Naira with the ₦ symbol.
 * Examples:
 *   formatNaira(17000) → "₦17,000"
 *   formatNaira(1500.5) → "₦1,501"
 *   formatNaira(-5000) → "-₦5,000"
 */
export function formatNaira(amount: number): string {
  const isNegative = amount < 0;
  const absAmount = Math.abs(Math.round(amount));
  const formatted = absAmount.toLocaleString('en-NG');
  return `${isNegative ? '-' : ''}₦${formatted}`;
}

/**
 * Format a compact naira amount for small displays.
 * Examples:
 *   formatNairaCompact(1500000) → "₦1.5M"
 *   formatNairaCompact(25000) → "₦25K"
 *   formatNairaCompact(500) → "₦500"
 */
export function formatNairaCompact(amount: number): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';

  if (abs >= 1_000_000) {
    return `${sign}₦${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (abs >= 1_000) {
    return `${sign}₦${(abs / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}₦${abs}`;
}
