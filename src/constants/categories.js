export const EXPENSE_CATEGORIES = [
  {
    name: 'Groceries',
    color: '#0F766E',
    subcategories: ['Veggies', 'Raw items', 'Dairy products', 'Batter'],
  },
  {
    name: 'Tea / Coffee',
    color: '#92400E',
    subcategories: ['Tea', 'Coffee'],
  },
  {
    name: 'Snacks',
    color: '#D97706',
    subcategories: ['Chips', 'Biscuits', 'Other'],
  },
  {
    name: 'Meal',
    color: '#DC2626',
    subcategories: ['Breakfast', 'Lunch', 'Dinner'],
  },
  {
    name: 'Petrol',
    color: '#1D4ED8',
    subcategories: ['Fuel'],
  },
  {
    name: 'Gym',
    color: '#4338CA',
    subcategories: ['Membership', 'Gear / Supplements'],
  },
  {
    name: 'Protein',
    color: '#B91C1C',
    subcategories: ['Chicken', 'Egg', 'Other'],
  },
  {
    name: 'Dress',
    color: '#7C3AED',
    subcategories: ['Clothing', 'Footwear / Accessories'],
  },
  {
    name: 'Split Paid',
    color: '#059669',
    subcategories: ['Settlement', 'Shared Bill'],
  },
  {
    name: 'Other',
    color: '#4B5563',
    subcategories: ['General'],
  },
];

export const CATEGORY_COLOR_MAP = Object.fromEntries(
  EXPENSE_CATEGORIES.map((c) => [c.name, c.color])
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
