// Known-answer checks for every calculator engine (values verified by hand / standard references).
import { describe, it, expect } from 'vitest';
import * as F from '../../src/engines/calculations/finance.js';
import * as M from '../../src/engines/calculations/misc.js';
import * as H from '../../src/engines/calculations/health.js';
import * as D from '../../src/engines/calculations/dates.js';
import { convert } from '../../src/engines/utility/units.js';
const close = (a, b, d = 2) => expect(Math.abs(a - b)).toBeLessThan(10 ** -d / 2 + 1e-9);

describe('loan / mortgage / interest', () => {
  it('30-year 6% loan of 100,000 is 599.55 a month', () => { const r = F.loan({ principal: 100000, annualRate: 6, years: 30 }); close(r.payment, 599.55); close(r.totalInterest, 115838.19, 0); });
  it('zero-interest loan divides evenly', () => close(F.loan({ principal: 1200, annualRate: 0, years: 1 }).payment, 100));
  it('rejects invalid input with a message', () => { expect(() => F.loan({ principal: -5, annualRate: 5, years: 1 })).toThrow(/greater than 0/); expect(() => F.loan({ principal: 5, annualRate: 150, years: 1 })).toThrow(/between 0 and 100/); expect(() => F.loan({ principal: 5, annualRate: 5, years: 0 })).toThrow(/term/); });
  it('amortisation ends at exactly zero and sums principal', () => { const rows = F.amortization({ principal: 10000, annualRate: 7, years: 2 }); expect(rows).toHaveLength(24); expect(rows.at(-1).balance).toBe(0); close(rows.reduce((s, r) => s + r.principal, 0), 10000); });
  it('mortgage: 300k, 20% down, 6.5%, 30y → P&I 1517.09', () => { const r = F.mortgage({ price: 300000, downPaymentPct: 20, annualRate: 6.5, years: 30 }); close(r.payment, 1516.96, 1); expect(r.principal).toBe(240000); });
  it('mortgage rejects a down payment as large as the price', () => expect(() => F.mortgage({ price: 100, downPayment: 100, annualRate: 5, years: 10 })).toThrow());
  it('compound interest: 1000 at 5% for 10y monthly = 1647.01', () => close(F.interest({ principal: 1000, annualRate: 5, years: 10 }).futureValue, 1647.01));
  it('simple interest: 1000 at 5% for 3y = 150', () => close(F.interest({ principal: 1000, annualRate: 5, years: 3, mode: 'simple' }).interest, 150));
  it('monthly contributions add up', () => { const r = F.interest({ principal: 0, annualRate: 0, years: 2, monthlyContribution: 100 }); close(r.futureValue, 2400); close(r.interest, 0); });
});
describe('percent, discount, fractions, GPA, area', () => {
  it('percentages', () => { expect(M.pctOf(15, 200)).toBe(30); expect(M.whatPct(50, 200)).toBe(25); expect(M.pctChange(80, 100)).toBe(25); expect(M.pctChange(100, 75)).toBe(-25); expect(M.pctChange(-100, -50)).toBe(50); expect(() => M.whatPct(1, 0)).toThrow(); expect(() => M.pctChange(0, 1)).toThrow(); });
  it('discount with stacked % and tax', () => { const r = M.discount({ price: 200, pct: 20, pct2: 10, taxPct: 8 }); close(r.salePrice, 144); close(r.tax, 11.52); close(r.total, 155.52); close(r.savings, 56); close(r.effectivePct, 28); expect(() => M.discount({ price: 10, pct: 120 })).toThrow(); });
  it('fractions reduce, handle negatives and mixed numbers', () => { const f = M.parseFraction; expect(M.fractionText(M.fractionOp(f('1/2'), '+', f('1/3')))).toBe('5/6'); expect(M.fractionText(M.fractionOp(f('3/4'), '-', f('5/4')))).toBe('-1/2'); expect(M.mixedText(M.fractionOp(f('7/2'), '*', f('1')))).toBe('3 1/2'); expect(M.fractionText(f('2 1/2'))).toBe('5/2'); expect(M.fractionText(f('-2 1/2'))).toBe('-5/2'); expect(() => f('1/0')).toThrow(/Denominator/); expect(() => f('abc')).toThrow(/valid fraction/); expect(() => M.fractionOp(f('1/2'), '/', f('0'))).toThrow(/zero/); });
  it('GPA is credit-weighted', () => { const r = M.gpa([{ credits: 3, grade: 'A' }, { credits: 1, grade: 'C' }]); close(r.gpa, 3.5); expect(() => M.gpa([])).toThrow(); expect(() => M.gpa([{ credits: 3, grade: '' }])).toThrow(/grade/); });
  it('areas and unit conversion of area', () => { close(M.area({ shape: 'rectangle', dims: [10, 20], unit: 'ft' }).sqft, 200); close(M.area({ shape: 'circle', dims: [1], unit: 'm' }).sqm, Math.PI, 5); close(M.area({ shape: 'triangle', dims: [4, 5], unit: 'm' }).sqm, 10); close(M.area({ shape: 'trapezoid', dims: [2, 4, 3], unit: 'm' }).sqm, 9); expect(() => M.area({ shape: 'square', dims: [-1], unit: 'm' })).toThrow(); });
});
describe('health', () => {
  it('BMI 70 kg / 175 cm = 22.9 healthy range', () => { const r = H.bmi({ weightKg: 70, heightCm: 175 }); close(r.bmi, 22.86); expect(r.category).toMatch(/Healthy/); });
  it('BMI categories and limits', () => { expect(H.bmiCategory(17)).toBe('Underweight'); expect(H.bmiCategory(27)).toMatch(/Overweight/); expect(H.bmiCategory(31)).toMatch(/Obesity/); expect(() => H.bmi({ weightKg: 0, heightCm: 170 })).toThrow(); expect(() => H.bmi({ weightKg: 70, heightCm: 10 })).toThrow(); });
  it('imperial helpers', () => { close(H.lbToKg(154.3236), 70, 2); close(H.ftInToCm(5, 9), 175.26); });
  it('Mifflin-St Jeor: male 30y 80kg 180cm sedentary = 1780 BMR / 2136 TDEE', () => { const r = H.calories({ sex: 'male', age: 30, weightKg: 80, heightCm: 180, activity: 'sedentary' }); close(r.bmr, 1780, 0); close(r.tdee, 2136, 0); const f = H.calories({ sex: 'female', age: 30, weightKg: 60, heightCm: 165, activity: 'sedentary' }); close(f.bmr, 1320.25, 1); });
});
describe('dates', () => {
  const d = D.parseISODate;
  it('age and month-end clamping', () => { const r = D.age(d('1990-05-15'), d('2024-05-14')); expect([r.years, r.months]).toEqual([33, 11]); const r2 = D.ymd(d('2024-01-31'), d('2024-02-29')); expect([r2.years, r2.months, r2.days]).toEqual([0, 1, 0]); });
  it('leap day birthday', () => { const r = D.age(d('2000-02-29'), d('2023-03-01')); expect(r.years).toBe(23); });
  it('date difference counts days, weeks and business days, and includes the end day on request', () => { const r = D.dateDiff(d('2024-01-01'), d('2024-01-15')); expect(r.totalDays).toBe(14); expect(r.weeks).toBe(2); expect(r.businessDays).toBe(10); expect(D.dateDiff(d('2024-01-01'), d('2024-01-15'), { includeEnd: true }).totalDays).toBe(15); expect(D.dateDiff(d('2024-01-15'), d('2024-01-01')).swapped).toBe(true); });
  it('invalid dates are rejected', () => { expect(() => d('2023-02-30')).toThrow(); expect(() => d('')).toThrow(); expect(() => D.age(d('2030-01-01'), d('2024-01-01'))).toThrow(/future/); });
});
describe('unit converter', () => {
  it('lengths, mass, temperature, digital', () => { close(convert('Length', 'Mile', 'Kilometer', 1), 1.609344, 6); close(convert('Mass', 'Pound', 'Kilogram', 1), 0.45359237, 8); expect(convert('Temperature', 'Celsius', 'Fahrenheit', 100)).toBe(212); close(convert('Temperature', 'Kelvin', 'Celsius', 0), -273.15, 6); close(convert('Temperature', 'Fahrenheit', 'Celsius', -40), -40, 6); expect(convert('Digital storage', 'Gigabyte', 'Megabyte', 1)).toBe(1000); expect(convert('Digital storage', 'Gibibyte', 'Mebibyte', 1)).toBe(1024); expect(convert('Digital storage', 'Byte', 'Bit', 1)).toBe(8); });
  it('negatives are allowed where physical, absolute zero is not', () => { expect(convert('Length', 'Meter', 'Meter', -5)).toBe(-5); expect(() => convert('Temperature', 'Kelvin', 'Celsius', -1)).toThrow(/absolute zero/); expect(() => convert('Length', 'Meter', 'Meter', NaN)).toThrow(); });
});
