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

export const CATEGORY_COLOR_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.name, c.color])
);

export const CATEGORY_INK_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.name, c.inkColor])
);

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
