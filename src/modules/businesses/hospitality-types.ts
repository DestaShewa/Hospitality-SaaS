export const hospitalityTypes = ['RESTAURANT', 'HOTEL', 'RESORT', 'CAFE', 'OTHER'] as const;

export type HospitalityTypeValue = (typeof hospitalityTypes)[number];
