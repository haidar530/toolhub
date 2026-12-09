import { calcTool, fmt } from './_calc.js';
import { adRevenue } from '../../engines/business/business.js';
const CUR = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'INR', 'PKR', 'JPY', 'AED'];
const PERIOD_DAYS = { day: 1, month: 30, year: 365 };
const money = (x, c) => { try { return new Intl.NumberFormat('en-US', { style: 'currency', currency: c }).format(x); } catch { return `${c} ${fmt(x)}`; } };
export default (root) => calcTool(root, {
  fields: [
    { id: 'basis', label: 'What traffic number do you have?', type: 'select', value: 'pv', options: [['pv', 'Page views (total pages loaded)'], ['sess', 'Sessions (visits)'], ['vis', 'Unique visitors (people)']], hint: 'Analytics tools report all three. One visitor can have several sessions, and one session can include several page views.' },
    { id: 'traffic', label: 'Traffic amount', value: 5000, min: 0 },
    { id: 'period', label: 'That number is per', type: 'select', value: 'day', options: [['day', 'Day'], ['month', 'Month (30 days)'], ['year', 'Year (365 days)']] },
    { id: 'spv', label: 'Sessions per visitor', value: 1.3, min: 1, show: (v) => v.basis === 'vis', hint: 'Average number of visits per person in that period.' },
    { id: 'pps', label: 'Page views per session', value: 1.6, min: 1, show: (v) => v.basis !== 'pv', hint: 'Often called pages/session in analytics.' },
    { id: 'cur', label: 'Currency', type: 'select', value: 'USD', options: CUR.map((c) => [c, c]) },
    { id: 'mode', label: 'Estimate earnings using', type: 'select', value: 'rpm', options: [['rpm', 'Page RPM (revenue per 1,000 page views)'], ['cpc', 'Click-through rate and cost per click']] },
    { id: 'rpm', label: 'Page RPM', unit: 'amount per 1,000 page views', value: 3, min: 0, show: (v) => v.mode === 'rpm', hint: 'RPM = earnings ÷ page views × 1,000. Take it from your ad dashboard if you have one; typical values vary widely by niche and country.' },
    { id: 'ctr', label: 'Ad click-through rate (CTR)', unit: '%', value: 1, min: 0, max: 100, show: (v) => v.mode === 'cpc' },
    { id: 'cpc', label: 'Average cost per click (CPC)', unit: 'amount', value: 0.3, min: 0, show: (v) => v.mode === 'cpc' },
    { id: 'ads', label: 'Ad units per page', value: 2, min: 1, show: (v) => v.mode === 'cpc' },
  ],
  compute: (v) => {
    if (v.traffic < 0) throw new Error('Traffic cannot be negative.');
    if (v.basis !== 'pv' && !(v.pps >= 1)) throw new Error('Page views per session must be at least 1.');
    if (v.basis === 'vis' && !(v.spv >= 1)) throw new Error('Sessions per visitor must be at least 1.');
    const perPeriodPv = v.basis === 'pv' ? v.traffic : v.basis === 'sess' ? v.traffic * v.pps : v.traffic * v.spv * v.pps, pvDay = perPeriodPv / PERIOD_DAYS[v.period];
    const r = adRevenue({ pageviews: pvDay, mode: v.mode, rpm: v.rpm, ctrPct: v.ctr, cpc: v.cpc, adsPerPage: v.ads });
    return {
      big: { label: 'Estimated monthly revenue (30 days)', value: money(r.monthly, v.cur) },
      rows: [['Page views per day (used for the estimate)', fmt(pvDay, 0)], ['Per day', money(r.daily, v.cur)], ['Per year (365 days)', money(r.yearly, v.cur)], ...(r.clicks != null ? [['Estimated ad clicks per day', fmt(r.clicks, 1)]] : [])],
      note: 'This is a planning estimate, not a prediction or a guarantee. Real earnings depend on audience location, topic, ad placement, seasonality, ad-blockers, invalid-traffic filtering and ad network policies, and publishers receive only a share of advertiser spend. The currency setting only labels the result; no exchange rates are applied, so enter your RPM/CPC in the same currency.',
    };
  },
});
