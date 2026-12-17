import { describe, expect, it } from 'vitest';
import { formatPlatformDate, formatPlatformDateTime } from '@/lib/platform-date-format';

describe('platform date formatting', () => {
  it('formats dates consistently in the Ethiopia platform time zone', () => {
    expect(formatPlatformDate('2026-12-16T21:30:00.000Z')).toBe('Dec 17, 2026');
    expect(formatPlatformDateTime('2026-12-16T21:30:00.000Z')).toBe(
      'Dec 17, 2026, 12:30 AM'
    );
  });

  it('returns a placeholder for invalid date values', () => {
    expect(formatPlatformDate('not-a-date')).toBe('—');
    expect(formatPlatformDateTime('not-a-date')).toBe('—');
  });
});
