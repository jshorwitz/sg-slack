export function formatYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function nextWeekDate(base: Date, preferredDow: number = 1): Date {
  const result = new Date(base);
  const currentDow = result.getDay();
  const daysUntilNextMonday = ((preferredDow - currentDow + 7) % 7) || 7;
  result.setDate(result.getDate() + daysUntilNextMonday);
  
  return result;
}

export function computeWhen(
  urgency?: 'low' | 'normal' | 'high'
): string {
  const now = new Date();
  
  if (urgency === 'high') {
    return 'today';
  }
  
  if (urgency === 'normal') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatYMD(tomorrow);
  }
  
  const nextMonday = nextWeekDate(now, 1);
  return formatYMD(nextMonday);
}

export function computeDeadline(
  mentionDate: Date,
  urgency?: 'low' | 'normal' | 'high',
  ampDeadline?: string
): string {
  if (ampDeadline) {
    return ampDeadline;
  }
  
  const now = new Date();
  
  if (urgency === 'high') {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatYMD(tomorrow);
  }
  
  const weekLater = new Date(mentionDate);
  weekLater.setDate(weekLater.getDate() + 7);
  return formatYMD(weekLater);
}

export function normalizeEstimateMinutes(n?: number): number | undefined {
  if (!n) return undefined;
  
  const buckets = [15, 30, 60, 90, 120, 180, 240];
  
  for (const bucket of buckets) {
    if (n <= bucket) {
      return bucket;
    }
  }
  
  return 240;
}
