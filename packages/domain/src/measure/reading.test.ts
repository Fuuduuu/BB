import { expect, test } from 'vitest';
import { formatReading, parseReading } from '@pcbk/domain/measure';

test('parse_reading_accepts_comma_and_dot', () => {
  for (const text of ['4,98V', '4.98v', '  4,98  V ', '4.98']) {
    expect(parseReading(text, 'voltage')).toEqual({ value: 4.98 });
  }
});

test('parse_reading_si_suffixes', () => {
  const readings = [
    ['5m', 0.005],
    ['5 mV', 0.005],
    ['4.7k', null],
    ['4k7', null],
    ['3m3 V', 0.0033],
    ['1,2M', null],
    ['2M2v', null],
  ] as const;

  for (const [text, value] of readings) {
    expect(parseReading(text, 'voltage')).toEqual(value === null ? null : { value });
  }
});

test('space_between_digits_is_rejected', () => {
  for (const text of ['3 5 V', '3 ,5', '3. 5', '1 000', '3\t5 V', '1\u00a0000']) {
    expect(parseReading(text, 'voltage'), text).toBeNull();
  }
});

test('space_before_unit_or_suffix_is_allowed', () => {
  for (const [text, value] of [
    ['5 mV', 0.005],
    ['3,5 V', 3.5],
    [' 4,98V ', 4.98],
    ['10 k', null],
  ] as const) {
    expect(parseReading(text, 'voltage'), text).toEqual(value === null ? null : { value });
  }
});

test('parse_reading_accepts_sign', () => {
  expect(parseReading('+5 V', 'voltage')).toEqual({ value: 5 });
  expect(parseReading('+3.3', 'voltage')).toEqual({ value: 3.3 });
  expect(parseReading('-5,0', 'voltage')).toEqual({ value: -5 });
  expect(parseReading('-4,98V', 'voltage')).toEqual({ value: -4.98 });
  expect(parseReading('-3m3 V', 'voltage')).toEqual({ value: -0.0033 });
});

test('invalid_voltage_returns_null', () => {
  const invalidReadings = [
    '',
    ' ',
    '+',
    '-',
    'm',
    'k',
    'V',
    'OL',
    'abc',
    '1e3',
    '1e999',
    'Infinity',
    'NaN',
    '1 A',
    '5Ω',
    '10 kΩ',
    '60 Hz',
    '1,2,3',
    '1.234,5',
    '1.2.3',
    '3m3.4',
    '5mm',
    '5K',
    '5vv',
    '3%V',
    '2+3',
    '9'.repeat(310),
  ];

  for (const reading of invalidReadings) {
    expect(parseReading(reading, 'voltage'), reading).toBeNull();
  }
});

test('format_reading_uses_decimal_comma_and_millivolts', () => {
  const readings = [
    [4.98, '4,98 V'],
    [4.9876, '4,988 V'],
    [12, '12 V'],
    [-5, '-5 V'],
    [1, '1 V'],
    [0.005, '5 mV'],
    [0.0033, '3,3 mV'],
    [0.5, '500 mV'],
    [0.003336, '3,34 mV'],
    [-0.0047, '-4,7 mV'],
    [0, '0 V'],
  ] as const;

  for (const [value, formatted] of readings) {
    expect(formatReading({ value }, 'voltage')).toBe(formatted);
  }
});

test('format_reading_switches_unit_after_rounding', () => {
  expect(formatReading({ value: 0.999999 }, 'voltage')).toBe('1 V');
  expect(formatReading({ value: -0.999999 }, 'voltage')).toBe('-1 V');
  expect(formatReading({ value: 0.999994 }, 'voltage')).toBe('999,99 mV');
});

test('parse_reading_resistance_units_and_multipliers', () => {
  for (const [text, value] of [
    ['10k', 10_000],
    ['4k7', 4700],
    ['10 kΩ', 10_000],
    ['2,2 M', 2_200_000],
    ['470 ohm', 470],
    ['470 OHM', 470],
    ['0,6', 0.6],
    ['5', 5],
    [' 3m3 Ω ', 0.0033],
  ] as const) {
    expect(parseReading(text, 'resistance'), text).toEqual({ value });
  }
  expect(parseReading('-5', 'resistance')).toBeNull();
});

test('parse_reading_diode_volts_and_millivolts', () => {
  for (const [text, value] of [
    ['0,62', 0.62],
    ['620 mV', 0.62],
    ['0.623V', 0.623],
    [' 620 mv ', 0.62],
  ] as const) {
    expect(parseReading(text, 'diode'), text).toEqual({ value });
  }
  expect(parseReading('-0,6', 'diode')).toBeNull();
});

test('parse_reading_overload_only_for_resistance_and_diode', () => {
  for (const text of ['OL', 'ol', ' OL ', 'oL']) {
    for (const mode of ['resistance', 'diode'] as const) {
      expect(parseReading(text, mode)).toEqual({ overload: true });
    }
    expect(parseReading(text, 'voltage')).toBeNull();
  }
});

test('invalid_resistance_and_diode_return_null', () => {
  for (const mode of ['resistance', 'diode'] as const) {
    for (const text of ['3 5', '3 ,5', '3. 5', '1 000', '', 'k', '-0', 'O L', 'OL1']) {
      expect(parseReading(text, mode), text).toBeNull();
    }
  }
  expect(parseReading('5K', 'resistance')).toEqual({ value: 5000 });
  expect(parseReading('5K', 'diode')).toBeNull();
  expect(parseReading('10 kV', 'resistance')).toBeNull();
  expect(parseReading('OL Ω', 'resistance')).toBeNull();
  expect(parseReading('5Ω', 'diode')).toBeNull();
  expect(parseReading('OL V', 'diode')).toBeNull();
});

test('format_reading_resistance_diode_and_overload', () => {
  for (const [value, formatted] of [
    [0.6, '0,6 Ω'],
    [470, '470 Ω'],
    [999.994, '999,99 Ω'],
    [999.996, '1 kΩ'],
    [4700, '4,7 kΩ'],
    [999_994, '999,99 kΩ'],
    [999_999.9, '1 MΩ'],
    [2_200_000, '2,2 MΩ'],
  ] as const) {
    expect(formatReading({ value }, 'resistance')).toBe(formatted);
  }
  expect(formatReading({ value: 0.623 }, 'diode')).toBe('0,623 V');
  expect(formatReading({ value: 0.6234 }, 'diode')).toBe('0,623 V');
  expect(formatReading({ value: 0.62 }, 'diode')).toBe('0,62 V');
  for (const mode of ['resistance', 'diode', 'voltage'] as const) {
    expect(formatReading({ overload: true }, mode)).toBe('OL');
  }
});

test('resistance_markings_and_multiplier_mode_limits', () => {
  for (const [input, value, display] of [
    ['10K', 10_000, '10 kΩ'],
    ['4K7', 4700, '4,7 kΩ'],
    ['4R7', 4.7, '4,7 Ω'],
    ['4r7', 4.7, '4,7 Ω'],
    ['1M2', 1_200_000, '1,2 MΩ'],
  ] as const) {
    const reading = parseReading(input, 'resistance');
    expect.soft(reading, input).toEqual({ value });
    expect.soft(reading && formatReading(reading, 'resistance'), input).toBe(display);
  }

  for (const mode of ['voltage', 'diode'] as const) {
    for (const input of ['5k', '5K', '1M', '4R7', '4r7']) {
      expect.soft(parseReading(input, mode), `${mode} ${input}`).toBeNull();
    }
    expect.soft(parseReading('5 mV', mode), mode).toEqual({ value: 0.005 });
  }
  expect.soft(parseReading('OL', 'voltage')).toBeNull();
  expect.soft(parseReading('OL', 'resistance')).toEqual({ overload: true });
  expect.soft(parseReading('OL', 'diode')).toEqual({ overload: true });
});
