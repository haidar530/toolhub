import { describe, it, expect } from 'vitest';
import { splitColumns } from '../../src/engines/pdf-processing/text.js';
const it_ = (str, x, y, w = 80) => ({ str, transform: [1, 0, 0, 10, x, y], width: w, height: 10 });
describe('splitColumns', () => {
  const left = Array.from({ length: 8 }, (_, i) => it_('left' + i, 40, 700 - i * 14, 220)), right = Array.from({ length: 8 }, (_, i) => it_('right' + i, 330, 700 - i * 14, 220));
  it('splits a clear two-column page and keeps column order', () => { const r = splitColumns([...right, ...left], 612); expect(r).toHaveLength(2); expect(r[0].every((i) => i.str.startsWith('left'))).toBe(true); expect(r[1].every((i) => i.str.startsWith('right'))).toBe(true); });
  it('leaves single-column text alone', () => { const one = Array.from({ length: 20 }, (_, i) => it_('line' + i, 60, 700 - i * 14, 480)); expect(splitColumns(one, 612)).toHaveLength(1); });
  it('does not split when a heading spans the gutter', () => { expect(splitColumns([...left, ...right, it_('Title across', 40, 740, 500)], 612)).toHaveLength(1); });
  it('handles tiny input', () => { expect(splitColumns([], 612)).toHaveLength(1); });
});
