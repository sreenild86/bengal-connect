/**
 * Paginate through ALL records of a table using findAll.
 * Handles >2000 records by batching automatically.
 */
export async function paginateAll<T>(
  findAllFn: (params: { offset: number; limit: number }) => Promise<{ records: T[]; hasMore: boolean }>,
): Promise<T[]> {
  const all: T[] = [];
  let offset = 0;
  let hasMore = true;
  while (hasMore) {
    const batch = await findAllFn({ offset, limit: 2000 });
    all.push(...batch.records);
    hasMore = batch.hasMore;
    offset += batch.records.length;
    if (batch.records.length === 0) break;
  }
  return all;
}

/** Mask email for non-trusted users */
export function maskEmail(e: string, trusted: boolean): string {
  return trusted ? e : (e ? e.replace(/(.{2}).*(@.*)/, '$1•••$2') : '');
}

/** Mask phone for non-trusted users */
export function maskPhone(p: string, trusted: boolean): string {
  return trusted ? p : (p ? p.replace(/.(?=.{4})/g, '•') : '');
}
