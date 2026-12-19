const PRIORITY_PRODUCT_KEYWORDS = [
  'fish amino acid',
  'panchagavya liquid',
  'humic acid',
  'poochi viratti pest repellent',
] as const;

/**
 * Returns the priority rank for featured organic liquid products so they appear
 * in the requested 1-4 display order on Home and Products pages.
 */
export function getProductPriorityRank(title?: string | null): number {
  const normalized = (title || '').trim().toLowerCase();
  const index = PRIORITY_PRODUCT_KEYWORDS.findIndex((keyword) =>
    normalized.includes(keyword)
  );
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

export function sortProductsByPriority<T extends { title?: string | null }>(
  items: readonly T[],
  fallbackCompare?: (a: T, b: T) => number
): T[] {
  return [...items].sort((a, b) => {
    const rankDiff = getProductPriorityRank(a.title) - getProductPriorityRank(b.title);
    if (rankDiff !== 0) return rankDiff;
    return fallbackCompare ? fallbackCompare(a, b) : 0;
  });
}
