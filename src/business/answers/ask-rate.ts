const windowMs = 60_000;

type Bucket = {
  startedAt: number;
  count: number;
};

const buckets = new Map<number, Bucket>();

export function takeAskSlot(userId: number, limit: number, now = Date.now()): boolean {
  const current = buckets.get(userId);
  if (!current || now - current.startedAt >= windowMs) {
    buckets.set(userId, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}

export function resetAskSlots(): void {
  buckets.clear();
}