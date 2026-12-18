/** Names for the ID types a blue tick request can carry. */
export const ID_LABEL: Record<string, string> = { national_id: 'National ID', passport: 'Passport', drivers_licence: 'Driver’s licence', voters_card: 'Voter’s card', other: 'Other ID' };

/** "5m ago", "3d ago", then a date. */
export function ago(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
