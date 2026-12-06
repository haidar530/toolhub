export function bmi({ weightKg, heightCm }) {
  if (!(weightKg > 0 && weightKg < 700)) throw new Error('Enter a weight between 1 and 700 kg');
  if (!(heightCm >= 50 && heightCm <= 272)) throw new Error('Enter a height between 50 and 272 cm');
  const v = weightKg / Math.pow(heightCm / 100, 2);
  return { bmi: v, category: bmiCategory(v) };
}
export const bmiCategory = (v) => (v < 18.5 ? 'Underweight' : v < 25 ? 'Healthy weight range' : v < 30 ? 'Overweight range' : 'Obesity range');
export const lbToKg = (lb) => lb * 0.45359237;
export const ftInToCm = (ft, inch) => (ft * 12 + inch) * 2.54;
export const ACTIVITY = { sedentary: ['Sedentary (little or no exercise)', 1.2], light: ['Light (1–3 days/week)', 1.375], moderate: ['Moderate (3–5 days/week)', 1.55], active: ['Very active (6–7 days/week)', 1.725], extra: ['Extra active (hard training or physical job)', 1.9] };
export function calories({ sex, age, weightKg, heightCm, activity }) {
  if (!(age >= 15 && age <= 100)) throw new Error('This estimate is intended for ages 15–100');
  if (!(weightKg > 20 && weightKg < 400)) throw new Error('Enter a weight between 20 and 400 kg');
  if (!(heightCm >= 100 && heightCm <= 250)) throw new Error('Enter a height between 100 and 250 cm');
  if (!ACTIVITY[activity]) throw new Error('Choose an activity level');
  const bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
  const tdee = bmr * ACTIVITY[activity][1];
  return { bmr, tdee };
}
