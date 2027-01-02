export const FLAT_OPTIONS = [
  '101',
  '102',
  '103',
  '201',
  '202',
  '203',
  '301',
  '302',
  '303',
  '401',
  '402',
  '403',
] as const;

export const EVENT_OPTIONS = [
  'Vinayak Chaturthi',
  'Dusshera',
  'New Year',
  'Diwali',
] as const;

export const CONCERN_CATEGORIES = [
  'Common Area',
  'Water Supply',
  'Lift / Elevator',
  'Power / Generator',
  'Parking',
  'Security',
  'Cleaning',
  'Plumbing',
  'Electrical',
  'Other',
] as const;

export function formatINR(n: number | string | null | undefined): string {
  return '₹' + Number(n || 0).toLocaleString('en-IN');
}

export function formatMonth(ym: string | null | undefined): string {
  if (!ym) return '—';
  const [y, m] = ym.split('-');
  if (!y || !m) return ym;
  const d = new Date(Number(y), Number(m) - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}
