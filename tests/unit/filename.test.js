import { describe, it, expect } from 'vitest';
import { sanitizeBaseName, buildFileName, zipEntryNames, extOf } from '../../src/engines/filename.js';

describe('output file names', () => {
  it('keeps the tool default when the field is empty or unusable', () => {
    for (const v of ['', '   ', undefined, null, '...', '///', '???', '.pdf']) expect(buildFileName('merged.pdf', v)).toBe('merged.pdf');
  });
  it('adds the correct extension automatically', () => {
    expect(buildFileName('x.pdf', 'My Notes')).toBe('My Notes.pdf'); expect(buildFileName('photo.jpg', 'Data Report')).toBe('Data Report.jpg'); expect(buildFileName('a.txt', 'My Document')).toBe('My Document.txt');
  });
  it('never duplicates the extension', () => {
    expect(buildFileName('x.pdf', 'report.pdf')).toBe('report.pdf'); expect(buildFileName('x.pdf', 'report.PDF')).toBe('report.pdf'); expect(buildFileName('x.pdf', 'report.pdf.pdf')).toBe('report.pdf');
    expect(buildFileName('x.jpg', 'pic.jpeg')).toBe('pic.jpg'); expect(buildFileName('x.png', 'pic.jpg')).toBe('pic.jpg.png'); expect(buildFileName('x.txt', 'v1.2')).toBe('v1.2.txt');
  });
  it('removes invalid and dangerous characters', () => {
    expect(buildFileName('x.pdf', 'a/b\\c:d*e?f"g<h>i|j')).toBe('a b c d e f g h i j.pdf');
    expect(buildFileName('x.pdf', 'line1\nline2\t\u0000end')).toBe('line1 line2 end.pdf');
    expect(buildFileName('x.pdf', '../../etc/passwd')).toBe('etc passwd.pdf'); expect(buildFileName('x.pdf', '.hidden')).toBe('hidden.pdf'); expect(buildFileName('x.pdf', 'name. ')).toBe('name.pdf');
    expect(buildFileName('x.pdf', 'evil‮fdp.exe')).not.toMatch(/‮/);
    expect(buildFileName('x.pdf', 'CON')).toBe('CON-file.pdf');
  });
  it('supports Unicode names: Urdu, Arabic, Persian, CJK, accents, emoji', () => {
    expect(buildFileName('x.pdf', 'میری دستاویز')).toBe('میری دستاویز.pdf'); expect(buildFileName('x.docx', 'تقرير البيانات')).toBe('تقرير البيانات.docx');
    expect(buildFileName('x.txt', 'نوٹس‌ہائے')).toBe('نوٹس‌ہائے.txt'); // keeps the zero-width non-joiner used in Urdu/Persian
    expect(buildFileName('x.pdf', '報告書')).toBe('報告書.pdf'); expect(buildFileName('x.pdf', 'Café résumé')).toBe('Café résumé.pdf'); expect(buildFileName('x.png', 'تصویر.png')).toBe('تصویر.png');
    expect(buildFileName('x.pdf', 'é')).toBe('é.pdf'); // NFC
  });
  it('limits very long names without cutting characters in half', () => {
    const n = buildFileName('x.pdf', 'ا'.repeat(300)); expect([...n].length).toBe(100 + 4);
  });
  it('numbers multiple files and zero-pads when there are 10 or more', () => {
    expect(buildFileName('p.jpg', 'Trip', { index: 2, total: 3 })).toBe('Trip-2.jpg'); expect(buildFileName('p.jpg', 'Trip', { index: 2, total: 12 })).toBe('Trip-02.jpg');
    expect(buildFileName('p.jpg', 'Trip', { index: 1, total: 1 })).toBe('Trip.jpg'); expect(buildFileName('p.jpg', '', { index: 2, total: 3 })).toBe('p.jpg');
  });
  it('names ZIP entries uniquely and keeps the originals when no name is typed', () => {
    expect(zipEntryNames(['a.png', 'b.jpg', 'a.png'], '')).toEqual(['a.png', 'b.jpg', 'a-2.png']);
    expect(zipEntryNames(['a.png', 'b.jpg'], 'Holiday')).toEqual(['Holiday-1.png', 'Holiday-2.jpg']); expect(zipEntryNames(['a.png'], 'Solo')).toEqual(['Solo.png']);
  });
  it('sanitizeBaseName and extOf basics', () => { expect(sanitizeBaseName('  A   B  ')).toBe('A B'); expect(extOf('x.TAR')).toBe('.tar'); expect(extOf('noext')).toBe(''); });
});
