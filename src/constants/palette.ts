export const DEFAULT_CATEGORY_COLOR = '#10B981';
export const DEFAULT_DEBT_COLOR = '#4F46E5';
export const DEFAULT_ACCOUNT_COLOR = '#0284C7';
export const DEFAULT_CREDIT_COLOR = '#E11D48';

export const BNPL_PLATFORMS = [
  { name: 'Affirm', color: '#4F46E5', icon: 'card-outline' },
  { name: 'Klarna', color: '#EC4899', icon: 'pricetag-outline' },
  { name: 'Afterpay', color: '#14B8A6', icon: 'bag-check-outline' },
  { name: 'PayPal Pay in 4', color: '#0070BA', icon: 'logo-paypal' },
  { name: 'Zip / Quadpay', color: '#8B5CF6', icon: 'flash-outline' },
  { name: 'Tarjeta / Cuotas', color: '#EF4444', icon: 'card-outline' },
] as const;

export const CATEGORY_COLOR_PALETTE = [
  '#E50914',
  '#38BDF8',
  '#1DB954',
  '#FF9900',
  '#9146FF',
  '#5865F2',
  '#F59E0B',
  '#10B981',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
  '#F43F5E',
] as const;
