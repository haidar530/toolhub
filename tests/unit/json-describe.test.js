import { describe, it, expect } from 'vitest';
import { describeJson, parseJson, formatJson } from '../../src/engines/developer/json.js';
const d = (s) => describeJson(JSON.parse(s));
describe('JSON key counting (array positions are not keys)', () => {
  it('flat object', () => { expect(d('{"a":1,"b":2,"c":3}')).toMatchObject({ type: 'object', topLevel: 3, keys: 3, objects: 1, arrays: 0, depth: 1 }); });
  it('nested objects count every property name at every level', () => { expect(d('{"a":{"b":{"c":1,"d":2}},"e":3}')).toMatchObject({ topLevel: 2, keys: 5, objects: 3, depth: 3 }); });
  it('arrays: items are not keys', () => { expect(d('[1,2,3]')).toMatchObject({ type: 'array', topLevel: 3, keys: 0, arrays: 1, depth: 1 }); expect(d('{"a":[1,2,3]}')).toMatchObject({ keys: 1, arrays: 1, depth: 2 }); });
  it('objects inside arrays contribute their own keys', () => { expect(d('{"users":[{"id":1,"name":"A"},{"id":2,"name":"B"}]}')).toMatchObject({ topLevel: 1, keys: 5, objects: 3, arrays: 1, depth: 3 }); });
  it('same key name in different objects counts each time', () => { expect(d('[{"id":1},{"id":2}]').keys).toBe(2); });
  it('empty containers and scalars', () => { expect(d('{}')).toMatchObject({ topLevel: 0, keys: 0, objects: 1, depth: 1 }); expect(d('[]')).toMatchObject({ topLevel: 0, arrays: 1, depth: 1 }); expect(d('42')).toMatchObject({ type: 'number', keys: 0, depth: 0 }); expect(d('null').type).toBe('null'); expect(d('"x"')).toMatchObject({ type: 'string', keys: 0 }); });
  it('nested empty array in object', () => { expect(d('{"a":[],"b":{}}')).toMatchObject({ keys: 2, objects: 2, arrays: 1, depth: 2 }); });
});
describe('JSON validation errors', () => {
  it('reports position for invalid JSON', () => { for (const bad of ['{"a":1,}', '{a:1}', '[1,2', '{"a":"x', "{'a':1}", '{"a":1}}', '[1 2]', '']) { const r = parseJson(bad); expect(r.ok).toBe(false); expect(typeof r.message).toBe('string'); } const r = parseJson('{\n  "a": 1,\n  b: 2\n}'); expect(r.line).toBe(3); });
  it('formats valid JSON and keeps values', () => { const r = formatJson('{"b":[1,{"c":2}],"a":null}', { indent: 2, sortKeys: true }); expect(r.ok).toBe(true); expect(JSON.parse(r.text)).toEqual({ a: null, b: [1, { c: 2 }] }); expect(r.text.startsWith('{\n  "a": null')).toBe(true); });
});
