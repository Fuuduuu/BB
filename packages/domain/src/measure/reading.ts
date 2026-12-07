export type ReadingMode = 'voltage' | 'resistance' | 'diode';
export type ParsedReading = { value: number } | { overload: true };

const siExponents: Readonly<Record<string, number>> = { m: -3, k: 3, M: 6 };
const voltageFormatter = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumFractionDigits: 3,
});
const twoDecimalFormatter = new Intl.NumberFormat('en-US', {
  useGrouping: false,
  maximumFractionDigits: 2,
});

export function parseReading(text: string, mode: 'voltage'): { value: number } | null;
export function parseReading(text: string, mode: ReadingMode): ParsedReading | null;
export function parseReading(text: string, mode: ReadingMode): ParsedReading | null {
  const input = text.trim();
  if (mode !== 'voltage') {
    if (mode !== 'resistance' && mode !== 'diode') return null;
    if (/^ol$/i.test(input)) return { overload: true };
    if (input.startsWith('-')) return null;
  }
  if (/\d\s+[\d.,]|[.,]\s+\d/.test(input)) return null;

  const unit = mode === 'resistance' ? /(?:Ω|ohm)$/iu : /[Vv]$/;
  let compact = input.replace(unit, '').replace(/\s/g, '');
  if (mode === 'resistance') {
    compact = compact.replace(/K/g, 'k').replace(/^(\+?\d+)[Rr](\d+)$/, '$1.$2');
  }
  const normalized = compact.replace(/^([+-]?\d+)([mkM])(\d+)$/, '$1.$3$2').replace(',', '.');
  const [, decimal, multiplier] = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))([mkM])?$/.exec(normalized) ?? [];
  if (decimal === undefined) return null;
  if (mode !== 'resistance' && (multiplier === 'k' || multiplier === 'M')) return null;

  const exponent = multiplier === undefined ? 0 : siExponents[multiplier];
  const value = Number(`${decimal}e${exponent}`);
  return Number.isFinite(value) ? { value } : null;
}

export function formatReading(reading: ParsedReading, mode: ReadingMode): string {
  if ('overload' in reading) return 'OL';
  const { value } = reading;
  switch (mode) {
    case 'resistance': {
      for (const [divisor, unit] of [
        [1, 'Ω'],
        [1000, 'kΩ'],
      ] as const) {
        const rounded = twoDecimalFormatter.format(value / divisor);
        if (Number(rounded) < 1000) return `${rounded.replace('.', ',')} ${unit}`;
      }
      return `${twoDecimalFormatter.format(value / 1_000_000).replace('.', ',')} MΩ`;
    }
    case 'diode':
      return `${voltageFormatter.format(value).replace('.', ',')} V`;
    case 'voltage': {
      if (value === 0) return '0 V';
      if (Math.abs(value) < 1) {
        const millivolts = twoDecimalFormatter.format(value * 1000);
        if (Math.abs(Number(millivolts)) < 1000) {
          return `${millivolts.replace('.', ',')} mV`;
        }
      }
      return `${voltageFormatter.format(value).replace('.', ',')} V`;
    }
  }
}
