// Hands a try-on picture from the try-on page to the enquiry form (same tab, in memory only).
export interface TryOnHandoff { file: File; designName: string; isFlash: boolean }

let pending: TryOnHandoff | null = null;
export const setTryOnHandoff = (h: TryOnHandoff) => { pending = h; };
/** Read without clearing, so it is safe inside React state initialisers (which can run twice). */
export const peekTryOnHandoff = () => pending;
export const clearTryOnHandoff = () => { pending = null; };
