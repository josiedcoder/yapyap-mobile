/** On the web big gifts always play their drawn animation (no video art). */
export type GiftClip = { url: string; layout: 'side'; version: number };
export const giftClip = (_id: string): string | null => null;
export function usePrefetchGiftClips() {}
