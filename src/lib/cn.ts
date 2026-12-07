export type ClassValue = string | number | false | null | undefined;

/** Penggabung className sederhana tanpa dependensi tambahan. */
export function cn(...values: ClassValue[]): string {
  return values.filter(Boolean).join(' ');
}
