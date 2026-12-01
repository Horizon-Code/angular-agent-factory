/** Pure business rule: total of a line, in minor units. */
export function lineTotal(quantity: number, unitPriceMinor: number): number {
  if (!Number.isInteger(quantity) || quantity <= 0) throw new Error('quantity must be a positive integer');
  return quantity * unitPriceMinor;
}
