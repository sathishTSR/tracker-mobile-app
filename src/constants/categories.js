export const EXPENSE_CATEGORIES = [
  {
    name: 'Groceries',
    color: '#A7D3C2',
    inkColor: '#1B4D3E',
    subcategories: ['Veggies', 'Raw items', 'Dairy products', 'Batter'],
  },
  {
    name: 'Tea / Coffee',
    color: '#E7B98A',
    inkColor: '#5C3814',
    subcategories: ['Tea', 'Coffee'],
  },
  {
    name: 'Snacks',
    color: '#EBD66E',
    inkColor: '#5E4E0B',
    subcategories: ['Chips', 'Biscuits', 'Other'],
  },
  {
    name: 'Meal',
    color: '#EBA69B',
    inkColor: '#69251C',
    subcategories: ['Breakfast', 'Lunch', 'Dinner'],
  },
  {
    name: 'Petrol',
    color: '#9EC3DF',
    inkColor: '#1E4663',
    subcategories: ['Fuel'],
  },
  {
    name: 'Gym',
    color: '#C3B8DF',
    inkColor: '#3B2F63',
    subcategories: ['Membership', 'Gear / Supplements'],
  },
  {
    name: 'Protein',
    color: '#D8A29C',
    inkColor: '#5B231E',
    subcategories: ['Chicken', 'Egg', 'Other'],
  },
  {
    name: 'Dress',
    color: '#C8C496',
    inkColor: '#484521',
    subcategories: ['Clothing', 'Footwear / Accessories'],
  },
  {
    name: 'Split Paid',
    color: '#97C9A6',
    inkColor: '#1D4D2D',
    subcategories: ['Settlement', 'Shared Bill'],
  },
  {
    name: 'Other',
    color: '#D6D3C6',
    inkColor: '#3D3C36',
    subcategories: ['General'],
  },
];

export const CATEGORY_COLOR_SWATCHES = [
  { color: '#A7D3C2', inkColor: '#1B4D3E', label: 'Mint' },
  { color: '#E7B98A', inkColor: '#5C3814', label: 'Caramel' },
  { color: '#EBD66E', inkColor: '#5E4E0B', label: 'Butter' },
  { color: '#EBA69B', inkColor: '#69251C', label: 'Coral' },
  { color: '#9EC3DF', inkColor: '#1E4663', label: 'Sky' },
  { color: '#C3B8DF', inkColor: '#3B2F63', label: 'Lavender' },
  { color: '#D8A29C', inkColor: '#5B231E', label: 'Rose' },
  { color: '#C8C496', inkColor: '#484521', label: 'Olive' },
  { color: '#97C9A6', inkColor: '#1D4D2D', label: 'Sage' },
  { color: '#D6D3C6', inkColor: '#3D3C36', label: 'Stone' },
];

export const CATEGORY_COLOR_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.name, c.color])
);

export const CATEGORY_INK_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.name, c.inkColor])
);

export function normalizeCategoryList(categories) {
  const source = Array.isArray(categories) ? categories : [];
  const seen = new Set();
  const out = [];
  for (const item of source) {
    const name = typeof item?.name === 'string' ? item.name.trim() : '';
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const subs = Array.isArray(item.subcategories)
      ? Array.from(
          new Set(
            item.subcategories
              .map((s) => (typeof s === 'string' ? s.trim() : ''))
              .filter(Boolean)
          )
        )
      : [];
    out.push({
      name,
      color:
        (typeof item.color === 'string' && item.color.trim()) || '#D6D3C6',
      inkColor:
        (typeof item.inkColor === 'string' && item.inkColor.trim()) || '#18191C',
      subcategories: subs,
    });
  }
  return out.length > 0 ? out : EXPENSE_CATEGORIES;
}

export function buildCategoryColorMaps(categories) {
  const colorMap = { ...CATEGORY_COLOR_MAP };
  const inkMap = { ...CATEGORY_INK_MAP };
  for (const cat of normalizeCategoryList(categories)) {
    colorMap[cat.name] = cat.color;
    inkMap[cat.name] = cat.inkColor;
  }
  return { colorMap, inkMap };
}

export const PAYMENT_APPS = [
  { label: 'Google Pay', packageName: 'com.google.android.apps.nbu.paisa.user' },
  { label: 'PhonePe', packageName: 'com.phonepe.app' },
  { label: 'Paytm', packageName: 'net.one97.paytm' },
];

export const RULE_PRESETS = [
  {
    name: 'HDFC Bank Debit',
    senderKeywords: ['alerts@hdfcbank.bank.in', 'HDFC Bank'],
    messageKeywords: ['debited'],
    matchMode: 'all',
    extractAmount: true,
    autoPrompt: true,
    includeSilent: true,
  },
  {
    name: 'Bank / UPI Debit',
    senderKeywords: [],
    messageKeywords: ['debited'],
    matchMode: 'all',
    extractAmount: true,
    autoPrompt: true,
    includeSilent: true,
  },
  {
    name: 'UPI Paid Alert',
    senderKeywords: [],
    messageKeywords: ['paid'],
    matchMode: 'any',
    extractAmount: true,
    autoPrompt: true,
    includeSilent: true,
  },
];

export function formatINR(value) {
  const num = Number(value) || 0;
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatCompactINR(value) {
  const num = Number(value) || 0;
  if (num >= 100000) {
    return `₹${(num / 100000).toFixed(1)}L`;
  }
  if (num >= 1000) {
    return `₹${(num / 1000).toFixed(1)}k`;
  }
  return formatINR(num);
}
