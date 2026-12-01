/** Pure business rule: an amount is within a limit when it does not exceed it. */
export function isWithinLimit(amountMinor: number, limitMinor: number): boolean {
  return amountMinor <= limitMinor;
}
