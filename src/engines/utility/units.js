// Factors convert to a base unit per category. Temperature uses functions.
export const UNITS = {
  Length: { base: 'm', units: { Meter: 1, Kilometer: 1000, Centimeter: 0.01, Millimeter: 0.001, Mile: 1609.344, Yard: 0.9144, Foot: 0.3048, Inch: 0.0254, 'Nautical mile': 1852 } },
  Mass: { base: 'kg', units: { Kilogram: 1, Gram: 0.001, Milligram: 1e-6, 'Metric ton': 1000, Pound: 0.45359237, Ounce: 0.028349523125, Stone: 6.35029318 } },
  Volume: { base: 'L', units: { Liter: 1, Milliliter: 0.001, 'Cubic meter': 1000, 'US gallon': 3.785411784, 'US quart': 0.946352946, 'US pint': 0.473176473, 'US cup': 0.2365882365, 'US fluid ounce': 0.0295735295625, Tablespoon: 0.01478676478125, Teaspoon: 0.00492892159375, 'Imperial gallon': 4.54609 } },
  Area: { base: 'm²', units: { 'Square meter': 1, 'Square kilometer': 1e6, 'Square centimeter': 1e-4, 'Square mile': 2589988.110336, 'Square yard': 0.83612736, 'Square foot': 0.09290304, 'Square inch': 0.00064516, Hectare: 10000, Acre: 4046.8564224 } },
  Speed: { base: 'm/s', units: { 'Meter/second': 1, 'Kilometer/hour': 1 / 3.6, 'Mile/hour': 0.44704, Knot: 0.514444444444, 'Foot/second': 0.3048 } },
  Time: { base: 's', units: { Second: 1, Millisecond: 0.001, Minute: 60, Hour: 3600, Day: 86400, Week: 604800, 'Year (365 days)': 31536000 } },
  'Digital storage': { base: 'B', units: { Byte: 1, Kilobyte: 1000, Megabyte: 1e6, Gigabyte: 1e9, Terabyte: 1e12, Kibibyte: 1024, Mebibyte: 1048576, Gibibyte: 1073741824, Bit: 0.125 } },
  Pressure: { base: 'Pa', units: { Pascal: 1, Kilopascal: 1000, Bar: 100000, PSI: 6894.757293168, Atmosphere: 101325, mmHg: 133.322387415 } },
  Energy: { base: 'J', units: { Joule: 1, Kilojoule: 1000, Calorie: 4.184, Kilocalorie: 4184, 'Watt-hour': 3600, 'Kilowatt-hour': 3.6e6, BTU: 1055.05585262 } },
  Temperature: { temp: true, units: { Celsius: 1, Fahrenheit: 1, Kelvin: 1 } },
};
const toC = { Celsius: (v) => v, Fahrenheit: (v) => ((v - 32) * 5) / 9, Kelvin: (v) => v - 273.15 };
const fromC = { Celsius: (v) => v, Fahrenheit: (v) => (v * 9) / 5 + 32, Kelvin: (v) => v + 273.15 };
export function convert(category, from, to, value) {
  const cat = UNITS[category]; if (!cat) throw new Error('Unknown category');
  if (!(from in cat.units) || !(to in cat.units)) throw new Error('Unknown unit');
  if (!Number.isFinite(value)) throw new Error('Enter a number');
  if (cat.temp) { const c = toC[from](value); if (c < -273.15 - 1e-9) throw new Error('Temperature is below absolute zero'); return fromC[to](c); }
  return (value * cat.units[from]) / cat.units[to];
}
export function formatResult(v) { if (v === 0) return '0'; const a = Math.abs(v); if (a >= 1e12 || a < 1e-6) return v.toExponential(6); return String(Number(v.toPrecision(10))); }
