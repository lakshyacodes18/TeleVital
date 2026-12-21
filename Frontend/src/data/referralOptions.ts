export type ReferralPriority = 'Critical' | 'Urgent' | 'Routine'

export type RedFlagOption = {
  id: string
  label: string
}

// PLACEHOLDER wording pending clinical review before real-world use; IDs match Backend/src/utils/referralValidation.js
export const RED_FLAG_OPTIONS: RedFlagOption[] = [
  { id: 'chest_pain', label: 'Chest pain or tightness' },
  { id: 'breathing_difficulty', label: 'Difficulty breathing' },
  { id: 'unresponsive', label: 'Unresponsive or hard to wake up' },
  { id: 'severe_bleeding', label: 'Severe bleeding' },
  { id: 'seizure', label: 'Fits or seizures' },
  {
    id: 'stroke_signs',
    label: 'Sudden face droop, arm weakness, or slurred speech',
  },
  { id: 'severe_abdominal_pain', label: 'Severe abdominal pain' },
  { id: 'pregnancy_emergency', label: 'Pregnancy or delivery emergency' },
  { id: 'severe_injury', label: 'Severe injury or burn' },
  { id: 'poisoning_or_overdose', label: 'Poisoning or overdose' },
]

export type UrgencyOption = {
  id: ReferralPriority
  label: string
  description: string
}

export const URGENCY_OPTIONS: UrgencyOption[] = [
  {
    id: 'Critical',
    label: 'Critical',
    description: 'Life-threatening or unstable; needs a specialist right away.',
  },
  {
    id: 'Urgent',
    label: 'Urgent',
    description: 'Needs timely specialist advice today, not immediate.',
  },
  {
    id: 'Routine',
    label: 'Routine',
    description: 'Stable condition; non-urgent specialist guidance.',
  },
]

export type VitalKey =
  | 'systolic'
  | 'diastolic'
  | 'heartRate'
  | 'oxygenLevel'
  | 'temperature'
  | 'respiratoryRate'
  | 'weight'

export type VitalFieldConfig = {
  key: VitalKey
  label: string
  unit: string
  min: number
  max: number
  step: string
  placeholder: string
}

// Bounds match Backend/src/utils/referralValidation.js
export const VITAL_FIELDS: VitalFieldConfig[] = [
  {
    key: 'systolic',
    label: 'Systolic blood pressure',
    unit: 'mmHg',
    min: 50,
    max: 300,
    step: '1',
    placeholder: 'e.g. 120',
  },
  {
    key: 'diastolic',
    label: 'Diastolic blood pressure',
    unit: 'mmHg',
    min: 30,
    max: 200,
    step: '1',
    placeholder: 'e.g. 80',
  },
  {
    key: 'heartRate',
    label: 'Heart rate',
    unit: 'bpm',
    min: 20,
    max: 250,
    step: '1',
    placeholder: 'e.g. 84',
  },
  {
    key: 'oxygenLevel',
    label: 'Oxygen level',
    unit: '%',
    min: 50,
    max: 100,
    step: '1',
    placeholder: 'e.g. 98',
  },
  {
    key: 'temperature',
    label: 'Temperature',
    unit: '°C',
    min: 30,
    max: 45,
    step: '0.1',
    placeholder: 'e.g. 37.2',
  },
  {
    key: 'respiratoryRate',
    label: 'Respiratory rate',
    unit: 'breaths/min',
    min: 4,
    max: 80,
    step: '1',
    placeholder: 'e.g. 18',
  },
  {
    key: 'weight',
    label: 'Weight',
    unit: 'kg',
    min: 0.5,
    max: 500,
    step: '0.1',
    placeholder: 'e.g. 58',
  },
]
