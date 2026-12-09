import { describe, it, expect } from 'vitest';
import { evaluate, formatNumber } from '../../src/engines/calculations/math.js';
const ev = (e, angle = 'deg') => formatNumber(evaluate(e, { angle }));
const err = (e, angle = 'deg') => { try { evaluate(e, { angle }); } catch (x) { return x.message; } return null; };

describe('scientific calculator: roots, powers and superscripts', () => {
  it('square roots with and without brackets', () => { expect(ev('√16')).toBe('4'); expect(ev('sqrt 16')).toBe('4'); expect(ev('√(16)')).toBe('4'); expect(ev('sqrt(2)')).toBe('1.41421356237'); expect(ev('√16+9')).toBe('13'); expect(ev('2√9')).toBe('6'); expect(ev('cbrt(27)')).toBe('3'); });
  it('exponents and unicode superscripts', () => { expect(ev('2^10')).toBe('1024'); expect(ev('2²')).toBe('4'); expect(ev('10³')).toBe('1000'); expect(ev('2⁻¹')).toBe('0.5'); expect(ev('2^3^2')).toBe('512'); expect(ev('2^-2')).toBe('0.25'); expect(ev('(1+1)²')).toBe('4'); });
  it('negative base: unary minus binds after the power', () => { expect(ev('-2^2')).toBe('-4'); expect(ev('(-2)^2')).toBe('4'); expect(ev('(-2)^3')).toBe('-8'); });
});
describe('scientific calculator: angles and trigonometry', () => {
  it('degree mode gives exact values for common angles', () => { expect(ev('sin(30)')).toBe('0.5'); expect(ev('cos(60)')).toBe('0.5'); expect(ev('sin(90)')).toBe('1'); expect(ev('sin(180)')).toBe('0'); expect(ev('cos(90)')).toBe('0'); expect(ev('cos(180)')).toBe('-1'); expect(ev('tan(45)')).toBe('1'); expect(ev('sin(270)')).toBe('-1'); expect(ev('sin 30')).toBe('0.5'); });
  it('radian mode', () => { expect(ev('sin(pi/2)', 'rad')).toBe('1'); expect(ev('sin(pi)', 'rad')).toBe('0'); expect(ev('cos(pi)', 'rad')).toBe('-1'); expect(ev('tan(pi/4)', 'rad')).toBe('1'); expect(ev('sin(1)', 'rad')).toBe('0.841470984808'); });
  it('inverse functions return angles in the selected unit', () => { expect(ev('asin(1)')).toBe('90'); expect(ev('acos(0)')).toBe('90'); expect(ev('atan(1)')).toBe('45'); expect(ev('asin(1)', 'rad')).toBe('1.57079632679'); });
  it('reports undefined results instead of huge numbers', () => { expect(err('tan(90)')).toMatch(/undefined at 90 degrees/); expect(err('tan(270)')).toMatch(/undefined/); expect(err('tan(pi/2)', 'rad')).toMatch(/undefined/); expect(err('asin(2)')).toMatch(/between -1 and 1/); expect(err('acos(-1.5)')).toMatch(/between -1 and 1/); });
});
describe('scientific calculator: precedence, percent and modulo', () => {
  it('operator precedence', () => { expect(ev('2+3*4')).toBe('14'); expect(ev('(2+3)*4')).toBe('20'); expect(ev('10-4-3')).toBe('3'); expect(ev('100/10/2')).toBe('5'); expect(ev('2*3^2')).toBe('18'); expect(ev('2^3!')).toBe('64'); expect(ev('1-2*-3')).toBe('7'); expect(ev('2(3+4)')).toBe('14'); expect(ev('2pi', 'rad')).toBe('6.28318530718'); });
  it('percent and modulo', () => { expect(ev('50%')).toBe('0.5'); expect(ev('200*10%')).toBe('20'); expect(ev('7%3')).toBe('1'); expect(ev('7 mod 3')).toBe('1'); expect(ev('-7 mod 3')).toBe('-1'); expect(ev('50%+1')).toBe('1.5'); });
  it('factorial, logs and constants', () => { expect(ev('5!')).toBe('120'); expect(ev('0!')).toBe('1'); expect(ev('log(1000)')).toBe('3'); expect(ev('log10(100)')).toBe('2'); expect(ev('log2(8)')).toBe('3'); expect(ev('ln(e)')).toBe('1'); expect(ev('exp(0)')).toBe('1'); expect(ev('abs(-3.5)')).toBe('3.5'); expect(ev('0.1+0.2')).toBe('0.3'); });
});
describe('scientific calculator: invalid input is rejected with a clear message', () => {
  it('division by zero', () => { expect(err('5/0')).toMatch(/Division by zero/); expect(err('0/0')).toMatch(/Division by zero/); expect(err('5 mod 0')).toMatch(/modulo 0/); expect(err('0^-1')).toMatch(/Division by zero/); });
  it('domain errors', () => { expect(err('sqrt(-4)')).toMatch(/negative number/); expect(err('√(-1)')).toMatch(/negative number/); expect(err('ln(0)')).toMatch(/greater than 0/); expect(err('log(-5)')).toMatch(/greater than 0/); expect(err('(-8)^(1/3)')).toMatch(/not a real number/); expect(err('(-1)!')).toMatch(/non-negative/); expect(err('2.5!')).toMatch(/whole number/); expect(err('171!')).toMatch(/too large/); });
  it('syntax errors', () => { expect(err('')).toMatch(/Enter an expression/); expect(err('5+')).toMatch(/ends unexpectedly/); expect(err('(1+2')).toMatch(/Missing closing bracket/); expect(err('1..2')).toMatch(/two decimal points/); expect(err('sin()')).toMatch(/needs a number/); expect(err('foo(2)')).toMatch(/Unknown name/); expect(err('2 $ 3')).toMatch(/Unexpected character/); expect(err('sqrt')).toMatch(/needs a number or a bracket/); expect(err('1+*2')).toMatch(/Unexpected/); });
  it('never evaluates arbitrary code', () => { expect(err('alert(1)')).toMatch(/Unknown name/); expect(err('constructor')).toMatch(/Unknown name/); expect(err('__proto__')).toMatch(/Unknown name/); });
});
