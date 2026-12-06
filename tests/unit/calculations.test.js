import { describe, it, expect } from 'vitest';
import { evaluate, formatNumber, factorial } from '../../src/engines/calculations/math.js';
import { loan, mortgage, interest, amortization } from '../../src/engines/calculations/finance.js';
import { bmi, calories, lbToKg, ftInToCm } from '../../src/engines/calculations/health.js';
import { parseISODate, age, dateDiff, ymd, isLeap, businessDays } from '../../src/engines/calculations/dates.js';
import { pctOf, whatPct, pctChange, discount, parseFraction, fractionOp, fractionText, mixedText, gpa, area } from '../../src/engines/calculations/misc.js';
const D = parseISODate;
describe('scientific evaluator', () => {
  it('handles precedence and parentheses', () => { expect(evaluate('2+3*4')).toBe(14); expect(evaluate('(2+3)*4')).toBe(20); expect(evaluate('2^3^2')).toBe(512); expect(evaluate('-2^2')).toBe(-4); });
  it('supports functions, constants, degrees', () => { expect(evaluate('sin(90)', { angle: 'deg' })).toBeCloseTo(1); expect(evaluate('sqrt(16)+log(100)')).toBe(6); expect(evaluate('ln(e)')).toBeCloseTo(1); expect(evaluate('2pi')).toBeCloseTo(6.283185307); expect(evaluate('5!')).toBe(120); expect(evaluate('asin(1)', { angle: 'deg' })).toBeCloseTo(90); });
  it('rejects bad input without executing code', () => { for (const bad of ['', '2+', '1/0', 'foo(1)', '2 $ 3', 'alert(1)', '(1+2', 'constructor']) expect(() => evaluate(bad)).toThrow(); });
  it('factorial bounds', () => { expect(factorial(0)).toBe(1); expect(() => factorial(171)).toThrow(); expect(() => factorial(1.5)).toThrow(); });
  it('formats floating error away', () => { expect(formatNumber(evaluate('0.1+0.2'))).toBe('0.3'); });
});
describe('finance', () => {
  it('loan payment matches reference', () => { const l = loan({ principal: 200000, annualRate: 6, years: 30 }); expect(l.payment).toBeCloseTo(1199.1, 1); expect(l.totalPaid).toBeCloseTo(431676.38, 0); });
  it('zero-rate loan', () => { expect(loan({ principal: 1200, annualRate: 0, years: 1 }).payment).toBe(100); });
  it('amortization ends at zero balance', () => { const r = amortization({ principal: 10000, annualRate: 5, years: 2 }); expect(r).toHaveLength(24); expect(r.at(-1).balance).toBeCloseTo(0, 6); });
  it('mortgage', () => { const m = mortgage({ price: 300000, downPaymentPct: 20, annualRate: 6.5, years: 30, propertyTaxYear: 3600, insuranceYear: 1200 }); expect(m.principal).toBe(240000); expect(m.payment).toBeCloseTo(1516.96, 1); expect(m.monthlyTotal).toBeCloseTo(m.payment + 400, 6); });
  it('interest', () => { expect(interest({ principal: 1000, annualRate: 5, years: 2, mode: 'simple' }).interest).toBe(100); expect(interest({ principal: 1000, annualRate: 5, years: 1, compoundsPerYear: 12 }).futureValue).toBeCloseTo(1051.16, 2); expect(interest({ principal: 0, annualRate: 12, years: 1, monthlyContribution: 100 }).futureValue).toBeGreaterThan(1200); });
  it('validation', () => { expect(() => loan({ principal: 0, annualRate: 5, years: 1 })).toThrow(); expect(() => loan({ principal: 1, annualRate: 5, years: 0 })).toThrow(); expect(() => mortgage({ price: 100, downPayment: 100, annualRate: 5, years: 1 })).toThrow(); });
});
describe('health', () => {
  it('bmi', () => { expect(bmi({ weightKg: 70, heightCm: 175 }).bmi).toBeCloseTo(22.86, 2); expect(bmi({ weightKg: 70, heightCm: 175 }).category).toMatch(/Healthy/); expect(bmi({ weightKg: 50, heightCm: 180 }).category).toBe('Underweight'); expect(() => bmi({ weightKg: 0, heightCm: 170 })).toThrow(); });
  it('unit conversion', () => { expect(lbToKg(154.3235)).toBeCloseTo(70, 2); expect(ftInToCm(5, 9)).toBeCloseTo(175.26, 2); });
  it('mifflin st jeor', () => { const r = calories({ sex: 'male', age: 30, weightKg: 80, heightCm: 180, activity: 'moderate' }); expect(r.bmr).toBeCloseTo(1780, 0); expect(r.tdee).toBeCloseTo(1780 * 1.55, 0); expect(calories({ sex: 'female', age: 30, weightKg: 60, heightCm: 165, activity: 'sedentary' }).bmr).toBeCloseTo(1320.25, 1); expect(() => calories({ sex: 'male', age: 5, weightKg: 20, heightCm: 110, activity: 'light' })).toThrow(); });
});
describe('dates', () => {
  it('age exact', () => { const a = age(D('1990-05-15'), D('2026-12-06')); expect([a.years, a.months, a.days]).toEqual([36, 6, 21]); });
  it('age leap-day birthday', () => { const a = age(D('2000-02-29'), D('2025-02-27')); expect(a.years).toBe(24); expect(age(D('2000-02-29'), D('2025-02-28')).years).toBe(25); expect(age(D('2000-02-29'), D('2025-03-01')).years).toBe(25); expect(isLeap(2100)).toBe(false); expect(isLeap(2000)).toBe(true); });
  it('month-end clamping', () => { expect(ymd(D('2024-01-31'), D('2024-03-01'))).toEqual({ years: 0, months: 1, days: 1 }); expect(ymd(D('2024-02-29'), D('2025-02-28'))).toEqual({ years: 1, months: 0, days: 0 }); });
  it('age future/boundary', () => { expect(() => age(D('2030-01-01'), D('2026-01-01'))).toThrow(); expect(age(D('2026-12-06'), D('2026-12-06')).totalDays).toBe(0); expect(age(D('2000-12-06'), D('2026-12-06')).daysUntilBirthday).toBe(365); });
  it('date diff', () => { const d = dateDiff(D('2024-02-28'), D('2024-03-01')); expect(d.totalDays).toBe(2); expect(dateDiff(D('2024-03-01'), D('2024-02-28')).swapped).toBe(true); expect(dateDiff(D('2026-01-01'), D('2026-01-31'), { includeEnd: true }).totalDays).toBe(31); expect(dateDiff(D('2025-01-01'), D('2026-01-01')).totalDays).toBe(365); expect(dateDiff(D('2024-01-01'), D('2025-01-01')).totalDays).toBe(366); });
  it('business days', () => { expect(businessDays(D('2026-12-07'), D('2026-12-11'), true)).toBe(5); expect(businessDays(D('2026-12-05'), D('2026-12-06'), true)).toBe(0); });
  it('invalid dates', () => { expect(() => D('2025-02-30')).toThrow(); expect(() => D('')).toThrow(); });
});
describe('misc calculators', () => {
  it('percentages', () => { expect(pctOf(15, 200)).toBe(30); expect(whatPct(50, 200)).toBe(25); expect(pctChange(80, 100)).toBe(25); expect(() => whatPct(1, 0)).toThrow(); expect(() => pctChange(0, 5)).toThrow(); });
  it('discount', () => { const d = discount({ price: 100, pct: 20, pct2: 10, taxPct: 10 }); expect(d.salePrice).toBeCloseTo(72); expect(d.total).toBeCloseTo(79.2); expect(d.savings).toBeCloseTo(28); expect(() => discount({ price: 10, pct: 120 })).toThrow(); });
  it('fractions', () => { const a = parseFraction('1/2'), b = parseFraction('1/3'); expect(fractionText(fractionOp(a, '+', b))).toBe('5/6'); expect(fractionText(fractionOp(a, '/', b))).toBe('3/2'); expect(mixedText(fractionOp(a, '/', b))).toBe('1 1/2'); expect(parseFraction('2 1/2')).toEqual({ n: 5, d: 2 }); expect(parseFraction('-3/-6')).toEqual({ n: 1, d: 2 }); expect(() => fractionOp(a, '/', parseFraction('0'))).toThrow(); expect(() => parseFraction('1/0')).toThrow(); expect(() => parseFraction('abc')).toThrow(); expect(mixedText(parseFraction('-7/2'))).toBe('-3 1/2'); });
  it('gpa', () => { expect(gpa([{ grade: 'A', credits: 3 }, { grade: 'B', credits: 3 }]).gpa).toBe(3.5); expect(gpa([{ grade: 'A-', credits: 4 }, { grade: 'C', credits: 2 }]).gpa).toBeCloseTo(3.1333, 3); expect(() => gpa([])).toThrow(); });
  it('area', () => { expect(area({ shape: 'rectangle', dims: [10, 12], unit: 'ft' }).sqft).toBeCloseTo(120, 6); expect(area({ shape: 'circle', dims: [1], unit: 'm' }).sqm).toBeCloseTo(Math.PI, 8); expect(area({ shape: 'trapezoid', dims: [2, 4, 5], unit: 'm' }).sqm).toBe(15); expect(() => area({ shape: 'square', dims: [-1], unit: 'm' })).toThrow(); });
});
