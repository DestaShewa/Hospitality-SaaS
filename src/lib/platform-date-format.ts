const PLATFORM_LOCALE = 'en-ET';
const PLATFORM_TIME_ZONE = 'Africa/Addis_Ababa';

const dateOptions: Intl.DateTimeFormatOptions = {
  calendar: 'gregory',
  day: '2-digit',
  month: 'short',
  numberingSystem: 'latn',
  timeZone: PLATFORM_TIME_ZONE,
  year: 'numeric',
};

export function formatPlatformDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(PLATFORM_LOCALE, dateOptions).format(date);
}

export function formatPlatformDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  return new Intl.DateTimeFormat(PLATFORM_LOCALE, {
    ...dateOptions,
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
