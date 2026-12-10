/**
 * Index of an array slot ("lane"). 0 is the array that is being sorted; every
 * other number is an extra array of the same length that starts out empty.
 * Lanes are created on first use, so an algorithm can use as many as it needs.
 */
export type ArrayPointer = number;
