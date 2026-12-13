const CYR_TO_LAT: Record<string, string> = { А: 'A', В: 'B', Е: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', У: 'Y', Х: 'X' };

/** "СА 1234 АВ" → "CA1234AB" (Bulgarian plates use only Latin-lookalike Cyrillic letters). */
export function normalizePlate(plate: string) {
  return plate
    .toUpperCase()
    .split('')
    .map((ch) => CYR_TO_LAT[ch] ?? ch)
    .join('')
    .replace(/[^A-Z0-9]/g, '');
}
