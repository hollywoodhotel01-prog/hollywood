export interface RecentSortable {
  createdAt?: string;
  date?: string;
  checkIn?: string;
  advanceDate?: string;
}

/**
 * Orders records with the most recent entries first.
 * Preserves input order for legacy items missing `createdAt` unless `fallbackToDate` is enabled
 * (useful when hydrating from IndexedDB where rows are returned sorted by ID ascending).
 */
export function sortRecentFirst<T extends RecentSortable>(
  items: T[],
  fallbackToDate = false
): T[] {
  return [...items].sort((a, b) => {
    const ta = a.createdAt ? Date.parse(a.createdAt) : NaN;
    const tb = b.createdAt ? Date.parse(b.createdAt) : NaN;
    const aHasCreated = !isNaN(ta);
    const bHasCreated = !isNaN(tb);
    if (aHasCreated && bHasCreated) return tb - ta;
    if (aHasCreated !== bHasCreated) return bHasCreated ? 1 : -1;
    if (fallbackToDate) {
      const da = a.date || a.advanceDate || a.checkIn || "";
      const db = b.date || b.advanceDate || b.checkIn || "";
      if (da !== db) return db.localeCompare(da);
    }
    return 0;
  });
}
