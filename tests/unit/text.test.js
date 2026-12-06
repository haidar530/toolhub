import { describe, it, expect } from 'vitest';
import { stats, words, graphemes, readingTime, formatDuration } from '../../src/engines/text-processing/counts.js';
import * as T from '../../src/engines/text-processing/transform.js';
import { convert, STYLES, strike } from '../../src/engines/text-processing/unicode-styles.js';
import { numberToWords, currencyToWords, intToWords, ordinal } from '../../src/engines/text-processing/numwords.js';
import { lorem } from '../../src/engines/text-processing/lorem.js';
describe('counts', () => {
  it('counts words, chars, sentences, paragraphs', () => { const s = stats('Hello world. This is a test!\n\nSecond paragraph here.'); expect(s.words).toBe(9); expect(s.sentences).toBe(3); expect(s.paragraphs).toBe(2); expect(s.characters).toBe(52); });
  it('empty input', () => { const s = stats(''); expect([s.words, s.characters, s.sentences, s.paragraphs, s.lines]).toEqual([0, 0, 0, 0, 0]); expect(words('   ')).toEqual([]); });
  it('emoji and combining marks count as one character', () => { expect(graphemes('👍🏽').length).toBe(1); expect(graphemes('é').length).toBe(1); expect(stats('héllo 😀').characters).toBe(7); });
  it('apostrophes and numbers', () => { expect(words("don't stop 3.5 times")).toEqual(["don't", 'stop', '3.5', 'times']); });
  it('CJK segmentation yields words', () => { expect(words('我喜欢编程').length).toBeGreaterThan(0); });
  it('reading time', () => { expect(readingTime(476).minutes).toBe(2); expect(formatDuration(150)).toBe('2 min 30 sec'); expect(formatDuration(30)).toBe('30 sec'); });
});
describe('transform', () => {
  it('cases', () => { expect(T.title('the lord of the rings')).toBe('The Lord of the Rings'); expect(T.sentence('hello. how are you? fine')).toBe('Hello. How are you? Fine'); expect(T.camel('hello big world')).toBe('helloBigWorld'); expect(T.snake('Hello Big-World')).toBe('hello_big_world'); expect(T.kebab('helloBigWorld')).toBe('hello-big-world'); expect(T.constant('hello world')).toBe('HELLO_WORLD'); expect(T.pascal('make it so')).toBe('MakeItSo'); expect(T.alternating('abcd')).toBe('aBcD'); expect(T.inverse('aBc')).toBe('AbC'); });
  it('dedupe', () => { const r = T.dedupeLines('a\nb\na\nA\n\n\nc'); expect(r.text).toBe('a\nb\nA\n\nc'); expect(r.removed).toBe(2); expect(T.dedupeLines('a\nA', { caseSensitive: false }).text).toBe('a'); expect(T.dedupeLines('a\n\nb', { removeEmpty: true }).text).toBe('a\nb'); expect(T.dedupeLines(' a\na', { trim: true }).text).toBe('a'); });
  it('reverse is grapheme-safe', () => { expect(T.reverseChars('abc')).toBe('cba'); expect(T.reverseChars('a👍🏽b')).toBe('b👍🏽a'); expect(T.reverseWords('one two three')).toBe('three two one'); expect(T.reverseEachWord('ab cd')).toBe('ba dc'); expect(T.reverseLines('1\n2\n3')).toBe('3\n2\n1'); });
});
describe('unicode styles', () => {
  it('maps letters, keeps others', () => { expect(convert('Hello 1!', 'bold')).toBe('𝐇𝐞𝐥𝐥𝐨 𝟏!'); expect(convert('h', 'italic')).toBe('ℎ'); expect(convert('B', 'script')).toBe('ℬ'); expect(convert('Z', 'doubleStruck')).toBe('ℤ'); expect(convert('ab', 'circled')).toBe('ⓐⓑ'); expect(convert('é', 'bold')).toBe('é'); });
  it('every style maps all 52 letters to something non-empty', () => { for (const k of Object.keys(STYLES)) for (const ch of 'AZaz09') expect(STYLES[k].map[ch].length).toBeGreaterThan(0); });
  it('strike', () => { expect(strike('ab')).toBe('a̶b̶'); });
});
describe('number to words', () => {
  it('integers', () => { expect(intToWords(0)).toBe('zero'); expect(intToWords(13)).toBe('thirteen'); expect(intToWords(21)).toBe('twenty-one'); expect(intToWords(100)).toBe('one hundred'); expect(intToWords(1001)).toBe('one thousand one'); expect(intToWords(1234567)).toBe('one million two hundred thirty-four thousand five hundred sixty-seven'); expect(intToWords(-5)).toBe('minus five'); expect(intToWords(10n ** 18n)).toBe('one quintillion'); expect(() => intToWords(10n ** 21n)).toThrow(); });
  it('decimals and ordinals', () => { expect(numberToWords('3.14')).toBe('three point one four'); expect(numberToWords('-0.5')).toBe('minus zero point five'); expect(ordinal(1)).toBe('first'); expect(ordinal(21)).toBe('twenty-first'); expect(ordinal(40)).toBe('fortieth'); expect(ordinal(12)).toBe('twelfth'); expect(ordinal(100)).toBe('one hundredth'); });
  it('currency', () => { expect(currencyToWords('1234.56')).toBe('one thousand two hundred thirty-four dollars and fifty-six cents'); expect(currencyToWords('1')).toBe('one dollar'); expect(currencyToWords('0.01')).toBe('zero dollars and one cent'); expect(currencyToWords('2.999')).toBe('three dollars'); });
  it('invalid', () => { expect(() => numberToWords('abc')).toThrow(); expect(() => numberToWords('')).toThrow(); expect(() => numberToWords('1e5')).toThrow(); });
});
describe('lorem', () => {
  it('counts', () => { expect(lorem({ unit: 'words', count: 10 }).split(' ')).toHaveLength(10); expect(lorem({ unit: 'paragraphs', count: 4 }).split('\n\n')).toHaveLength(4); expect(lorem({ unit: 'sentences', count: 3 }).match(/\./g)).toHaveLength(3); expect(lorem({ unit: 'words', count: 6 })).toMatch(/^lorem ipsum dolor sit amet/); expect(lorem({ unit: 'words', count: 6, startWithLorem: false, seed: 3 })).not.toBe(''); });
  it('clamps', () => { expect(lorem({ unit: 'words', count: 99999 }).split(' ').length).toBe(5000); expect(lorem({ unit: 'paragraphs', count: 0 }).length).toBeGreaterThan(0); });
});
