import { describe, it, expect } from 'vitest';
import { gs1CheckDigit, validateBarcode as v } from '../../src/engines/utility/barcode.js';
describe('barcode validation', () => {
  it('GS1 check digits (known values)', () => { expect(gs1CheckDigit('590123412345')).toBe(7); expect(gs1CheckDigit('9638507')).toBe(4); expect(gs1CheckDigit('01234567890')).toBe(5); expect(gs1CheckDigit('1234567890123')).toBe(1); });
  it('EAN-13: adds or verifies the check digit and explains errors', () => { expect(v('EAN13', '590123412345').normalized).toBe('5901234123457'); expect(v('EAN13', '5901234123457').ok).toBe(true); expect(v('EAN13', '5901234123450').message).toMatch(/should be 7/); expect(v('EAN13', '12345').message).toMatch(/12 or 13 digits/); expect(v('EAN13', '59012341234AB').message).toMatch(/digits only/); });
  it('EAN-8, UPC-A and ITF-14', () => { expect(v('EAN8', '9638507').normalized).toBe('96385074'); expect(v('UPC', '01234567890').normalized).toBe('012345678905'); expect(v('UPC', '012345678900').ok).toBe(false); expect(v('ITF14', '1234567890123').normalized).toBe('12345678901231'); });
  it('Code 39, Codabar, Code 128', () => { expect(v('CODE39', 'ABC-123').ok).toBe(true); expect(v('CODE39', 'abc').message).toMatch(/capital/); expect(v('codabar', 'A12345B').ok).toBe(true); expect(v('codabar', '12345').ok).toBe(false); expect(v('CODE128', 'Hello 123!').ok).toBe(true); expect(v('CODE128', 'Héllo€').ok).toBe(false); expect(v('CODE128', '').ok).toBe(false); });
});

import { score, prepareCustomText } from '../../src/engines/utility/typing.js';
describe('typing score and custom text', () => {
  it('WPM uses 5 characters per word; net WPM subtracts mistakes', () => { const t = 'a'.repeat(100); let r = score(t, t, 60); expect(r.grossWpm).toBe(20); expect(r.netWpm).toBe(20); expect(r.accuracy).toBe(100); r = score(t, 'a'.repeat(90) + 'b'.repeat(10), 60); expect(r.grossWpm).toBe(20); expect(r.netWpm).toBe(18); expect(r.errors).toBe(10); expect(r.accuracy).toBe(90); r = score(t, t, 30); expect(r.netWpm).toBe(40); });
  it('empty input scores zero speed and full accuracy; zero time never divides by zero', () => { expect(score('abc', '', 60)).toMatchObject({ netWpm: 0, accuracy: 100 }); expect(score('abc', 'abc', 0).netWpm).toBe(0); });
  it('custom text is normalised and validated', () => { expect(prepareCustomText('  “Hello”\n\nit’s   fine—really ')).toBe('"Hello" it\'s fine-really'); expect(() => prepareCustomText('short')).toThrow(/at least/); expect(() => prepareCustomText('x'.repeat(4000))).toThrow(/under/); });
});
