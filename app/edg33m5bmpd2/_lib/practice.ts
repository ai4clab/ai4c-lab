/** Answers of the practice on the first page. They never appear in envelopes. */
export const PRACTICE = ['sea', 'travel', 'school'] as const
export type Practice = (typeof PRACTICE)[number]
