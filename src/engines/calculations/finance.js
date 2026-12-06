const round2 = (x) => Math.round((x + Number.EPSILON) * 100) / 100;
export function loan({ principal, annualRate, years, months = 0 }) {
  const n = Math.round(years * 12 + months);
  if (!(principal > 0)) throw new Error('Loan amount must be greater than 0');
  if (annualRate < 0 || annualRate > 100) throw new Error('Interest rate must be between 0 and 100');
  if (!(n >= 1) || n > 1200) throw new Error('Loan term must be between 1 month and 100 years');
  const r = annualRate / 100 / 12;
  const payment = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  const totalPaid = payment * n;
  return { n, monthlyRate: r, payment, totalPaid, totalInterest: totalPaid - principal };
}
export function amortization({ principal, annualRate, years, months = 0 }, maxRows = 1200) {
  const { n, monthlyRate: r, payment } = loan({ principal, annualRate, years, months });
  const rows = []; let bal = principal;
  for (let i = 1; i <= Math.min(n, maxRows); i++) {
    const interest = bal * r; let princ = payment - interest; if (i === n) princ = bal;
    bal = Math.max(0, bal - princ); rows.push({ month: i, payment: princ + interest, principal: princ, interest, balance: bal });
  }
  return rows;
}
export function mortgage({ price, downPaymentPct, downPayment, annualRate, years, propertyTaxYear = 0, insuranceYear = 0, hoaMonthly = 0 }) {
  if (!(price > 0)) throw new Error('Home price must be greater than 0');
  const down = downPayment != null && downPayment !== '' ? downPayment : (price * (downPaymentPct || 0)) / 100;
  if (down < 0 || down >= price) throw new Error('Down payment must be at least 0 and less than the home price');
  const principal = price - down;
  const l = loan({ principal, annualRate, years });
  const tax = propertyTaxYear / 12, ins = insuranceYear / 12;
  return { principal, down, ...l, tax, insurance: ins, hoa: hoaMonthly, monthlyTotal: l.payment + tax + ins + hoaMonthly };
}
export function interest({ principal, annualRate, years, mode = 'compound', compoundsPerYear = 12, monthlyContribution = 0 }) {
  if (principal < 0) throw new Error('Principal cannot be negative');
  if (!(years > 0)) throw new Error('Time must be greater than 0');
  if (annualRate < 0) throw new Error('Rate cannot be negative');
  const r = annualRate / 100;
  if (mode === 'simple') { const i = principal * r * years; return { futureValue: principal + i, interest: i, contributions: 0, principal }; }
  const m = compoundsPerYear;
  let fv = principal * Math.pow(1 + r / m, m * years);
  let contrib = 0;
  if (monthlyContribution) {
    const months = Math.round(years * 12); let bal = fv; // contributions at month end, interest compounded monthly-equivalent
    const rm = Math.pow(1 + r / m, m / 12) - 1;
    bal = principal * Math.pow(1 + rm, months);
    for (let k = 1; k <= months; k++) bal += monthlyContribution * Math.pow(1 + rm, months - k);
    fv = bal; contrib = monthlyContribution * months;
  }
  return { futureValue: fv, interest: fv - principal - contrib, contributions: contrib, principal };
}
export const money = (x, cur = 'USD', locale = 'en-US') => new Intl.NumberFormat(locale, { style: 'currency', currency: cur }).format(round2(x));
export { round2 };
