export interface PackUnitPriceInfo {
  displayTitle: string;
  breakdown: string;
  totalBaseUnits: number;
  unitPrice: number;
  unitSuffix: 'L' | 'kg';
  formatted: string;
}

function formatCleanNumber(value: number): string {
  return Number.isInteger(value) ? value.toString() : Number(value.toFixed(2)).toString();
}

/**
 * Parses a pack size label (e.g. "5L", "500 ml", "250ML x 2", "1.5 kg", "500 g x 3")
 * and computes total pack size, breakdown ("250ML x 2"), and normalized ₹/L or ₹/kg unit price.
 */
export function calculatePackUnitPrice(label: string, sellingPrice: number): PackUnitPriceInfo | null {
  if (!label) return null;

  const match = label
    .trim()
    .match(/(\d+(?:\.\d+)?)\s*(ml|l|ltr|litres?|liters?|g|gms?|grams?|kg|kgs?|kilograms?)\b(?:\s*[x×*]\s*(\d+))?/i);

  if (!match) return null;

  const rawValue = parseFloat(match[1]);
  const rawUnit = match[2].toLowerCase();
  const multiplier = match[3] ? Math.max(1, parseInt(match[3], 10)) : 1;

  if (!Number.isFinite(rawValue) || rawValue <= 0) return null;

  let baseUnits = 0;
  let unitSuffix: 'L' | 'kg' = 'L';
  let shortUnit = 'L';

  if (rawUnit === 'ml') {
    baseUnits = (rawValue / 1000) * multiplier;
    unitSuffix = 'L';
    shortUnit = 'ML';
  } else if (rawUnit === 'l' || rawUnit === 'ltr' || rawUnit.startsWith('lit')) {
    baseUnits = rawValue * multiplier;
    unitSuffix = 'L';
    shortUnit = 'L';
  } else if (rawUnit === 'g' || rawUnit.startsWith('gm') || rawUnit.startsWith('gram')) {
    baseUnits = (rawValue / 1000) * multiplier;
    unitSuffix = 'kg';
    shortUnit = 'G';
  } else if (rawUnit.startsWith('kg') || rawUnit.startsWith('kilogram')) {
    baseUnits = rawValue * multiplier;
    unitSuffix = 'kg';
    shortUnit = 'KG';
  } else {
    return null;
  }

  if (baseUnits <= 0) return null;

  // Format total display title (e.g. 5L -> "5 Litres", 1L -> "1 Litre", 250ML x 2 -> "500 ML")
  let displayTitle = label.trim();
  if (unitSuffix === 'L') {
    displayTitle =
      baseUnits < 1
        ? `${formatCleanNumber(baseUnits * 1000)} ML`
        : `${formatCleanNumber(baseUnits)} ${baseUnits === 1 ? 'Litre' : 'Litres'}`;
  } else {
    displayTitle =
      baseUnits < 1
        ? `${formatCleanNumber(baseUnits * 1000)} G`
        : `${formatCleanNumber(baseUnits)} KG`;
  }

  const breakdown = `${formatCleanNumber(rawValue)}${shortUnit} × ${multiplier}`;

  const validPrice = Number.isFinite(sellingPrice) && sellingPrice > 0;
  const unitPrice = validPrice ? sellingPrice / baseUnits : 0;
  const unitLabel = unitSuffix === 'L' ? 'Litre' : 'kg';
  const formatted = validPrice ? `₹${formatCleanNumber(unitPrice)}/${unitLabel}` : '';

  return {
    displayTitle,
    breakdown,
    totalBaseUnits: baseUnits,
    unitPrice,
    unitSuffix,
    formatted,
  };
}
