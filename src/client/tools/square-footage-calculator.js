import { calcTool, fmt } from './_calc.js';
import { area } from '../../engines/calculations/misc.js';
const dimsFor = { rectangle: ['Length', 'Width'], square: ['Side'], circle: ['Radius'], triangle: ['Base', 'Height'], trapezoid: ['Base A', 'Base B', 'Height'] };
export default (root) => calcTool(root, {
  fields: [{ id: 'shape', label: 'Shape', type: 'select', value: 'rectangle', options: Object.keys(dimsFor).map((k) => [k, k[0].toUpperCase() + k.slice(1)]) }, { id: 'unit', label: 'Unit', type: 'select', value: 'ft', options: [['ft', 'Feet'], ['in', 'Inches'], ['yd', 'Yards'], ['m', 'Meters'], ['cm', 'Centimeters']] },
    { id: 'd1', label: 'Length', labelFn: (v) => `${dimsFor[v.shape][0]} (in the unit chosen above)`, value: 12, min: 0 }, { id: 'd2', label: 'Width', labelFn: (v) => `${dimsFor[v.shape][1] || 'Width'} (in the unit chosen above)`, value: 10, min: 0, show: (v) => ['rectangle', 'triangle', 'trapezoid'].includes(v.shape) }, { id: 'd3', label: 'Height', labelFn: (v) => dimsFor[v.shape][2] || 'Height', value: 8, min: 0, show: (v) => v.shape === 'trapezoid' }],
  compute: (v) => {
    const n = dimsFor[v.shape].length; const dims = [v.d1, v.d2, v.d3].slice(0, n);
    const a = area({ shape: v.shape, dims, unit: v.unit });
    return { big: { label: 'Area', value: `${fmt(a.sqft)} sq ft` }, rows: [['Square meters', fmt(a.sqm)], ['Square yards', fmt(a.sqyd)], ['Square inches', fmt(a.sqin, 0)], ['Square centimeters', fmt(a.sqcm, 0)]], note: `Dimensions: ${dimsFor[v.shape].join(', ')}. For irregular rooms, split the floor plan into rectangles, calculate each and add them.` };
  },
});
