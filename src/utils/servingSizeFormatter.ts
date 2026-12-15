/**
 * Standard Serving Size Formatter and Parser
 * Strictly adheres to format: "Standard Serving Size: [portion] gm" or "Standard Serving Size: [portion] ml"
 * e.g., "Standard Serving Size: 120 gm (1 bowl)", "Standard Serving Size: 200 ml", "Standard Serving Size: 100 gm"
 */

export interface ParsedServingSize {
  amount: number;
  unit: 'gm' | 'ml';
  descriptor?: string;
  formatted: string;
}

export function parseServingSize(
  rawStandardServing?: string,
  servingGrams?: number,
  category?: string,
  name?: string
): ParsedServingSize {
  const raw = (rawStandardServing || '').trim();
  const lowerName = (name || '').toLowerCase();
  const lowerCat = (category || '').toLowerCase();

  const isLiquid =
    lowerCat === 'beverage' ||
    /milk|tea|coffee|juice|shake|lassi|buttermilk|chaas|water|soup|beverage|drink|coke|pepsi|frooti|maaza|curd|raita/i.test(
      lowerName
    );

  // 1. Explicit ml match: e.g. "200ml", "1 pack (200ml)", "1 glass (200 ml)"
  const mlMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:ml|milliliters?)/i);
  if (mlMatch) {
    const amount = parseFloat(mlMatch[1]);
    const descriptor = raw
      .replace(/\(?\d+(?:\.\d+)?\s*(?:ml|milliliters?)\)?/i, '')
      .replace(/[()]/g, '')
      .trim();
    const cleanDesc =
      descriptor && !/^(1|1\s*portion|1\s*serving)$/i.test(descriptor)
        ? descriptor
        : undefined;
    return {
      amount,
      unit: 'ml',
      descriptor: cleanDesc,
      formatted: cleanDesc ? `${amount} ml (${cleanDesc})` : `${amount} ml`,
    };
  }

  // 2. Explicit gm / g match: e.g. "1 bowl (120g)", "120 gm (1 bowl)", "1 plate (320g)", "50g", "100 gm"
  const gMatch = raw.match(/(\d+(?:\.\d+)?)\s*(?:gm|grams?|g\b)/i);
  if (gMatch) {
    const amount = parseFloat(gMatch[1]);
    const descriptor = raw
      .replace(/\(?\d+(?:\.\d+)?\s*(?:gm|grams?|g\b)\)?/i, '')
      .replace(/[()]/g, '')
      .trim();
    const cleanDesc =
      descriptor && !/^(1|1\s*portion|1\s*serving)$/i.test(descriptor)
        ? descriptor
        : undefined;
    return {
      amount,
      unit: 'gm',
      descriptor: cleanDesc,
      formatted: cleanDesc ? `${amount} gm (${cleanDesc})` : `${amount} gm`,
    };
  }

  // 3. If servingGrams is known and positive
  if (servingGrams && servingGrams > 0) {
    const unit: 'gm' | 'ml' = isLiquid ? 'ml' : 'gm';
    const descriptor =
      raw && raw !== `${servingGrams}` && raw !== '1 serving' && !/^\d+$/.test(raw)
        ? raw.replace(/[()]/g, '').trim()
        : undefined;
    return {
      amount: servingGrams,
      unit,
      descriptor,
      formatted: descriptor
        ? `${servingGrams} ${unit} (${descriptor})`
        : `${servingGrams} ${unit}`,
    };
  }

  // 4. If raw has a number without explicit unit (e.g. "2 eggs", "2 rotis", "1 plate")
  const numMatch = raw.match(/(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const count = parseFloat(numMatch[1]);
    const unit: 'gm' | 'ml' = isLiquid ? 'ml' : 'gm';
    let estimatedAmount = 100;

    if (/egg/i.test(raw) || /egg/i.test(lowerName)) {
      estimatedAmount = Math.round(count * 50);
    } else if (/roti|chapati|phulka/i.test(raw) || /roti/i.test(lowerName)) {
      estimatedAmount = Math.round(count * 35);
    } else if (/fruit|apple|banana/i.test(raw) || /fruit/i.test(lowerName)) {
      estimatedAmount = Math.round(count * 110);
    } else if (/plate/i.test(raw)) {
      estimatedAmount = 300;
    } else if (/bowl|katori/i.test(raw)) {
      estimatedAmount = 150;
    } else {
      estimatedAmount = Math.round(count * 100);
    }

    const desc = raw.replace(/[()]/g, '').trim();
    return {
      amount: estimatedAmount,
      unit,
      descriptor: desc,
      formatted: desc ? `${estimatedAmount} ${unit} (${desc})` : `${estimatedAmount} ${unit}`,
    };
  }

  // 5. Fallback standard portion
  const unit: 'gm' | 'ml' = isLiquid ? 'ml' : 'gm';
  const desc = raw && !/^(1\s*serving|1\s*portion)$/i.test(raw) ? raw.replace(/[()]/g, '').trim() : undefined;
  return {
    amount: 100,
    unit,
    descriptor: desc,
    formatted: desc ? `100 ${unit} (${desc})` : `100 ${unit}`,
  };
}

export function formatStandardServingSize(
  rawStandardServing?: string,
  servingGrams?: number,
  category?: string,
  name?: string,
  customOverride?: { amount: number; unit: 'gm' | 'ml'; descriptor?: string }
): string {
  if (customOverride) {
    const desc = customOverride.descriptor?.trim();
    return desc
      ? `${customOverride.amount} ${customOverride.unit} (${desc})`
      : `${customOverride.amount} ${customOverride.unit}`;
  }

  const parsed = parseServingSize(rawStandardServing, servingGrams, category, name);
  return parsed.formatted;
}
