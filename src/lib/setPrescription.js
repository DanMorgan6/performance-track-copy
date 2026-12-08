export const setPrescriptionFields = [
  { key: 'reps', label: 'Reps', example: '8–12' },
  { key: 'weight', label: 'Weight', example: '20 kg' },
  { key: 'percent_1rm', label: '%1RM', example: '75', inputMode: 'decimal' },
  { key: 'rir', label: 'RIR', example: '2', inputMode: 'decimal' },
  { key: 'tempo', label: 'Tempo', example: '3-1-1-0' },
  { key: 'hold', label: 'Hold', example: '30 s' },
  { key: 'rest', label: 'Rest', example: '90 s' },
  { key: 'duration', label: 'Duration', example: '2 min' },
  { key: 'rpe', label: 'RPE', example: '7', inputMode: 'decimal' },
];

export function getSetCount(exercise, fallback = 1) {
  return Math.max(1, Math.min(100, Math.floor(Number(exercise?.sets)) || fallback));
}

export function getSetPrescription(exercise, index = 0) {
  return exercise?.set_prescriptions?.[index] ?? exercise?.set_prescriptions?.[0] ?? exercise ?? {};
}

export function describeSetPrescription(set) {
  const fields = setPrescriptionFields.flatMap(({ key, label }) => {
    const value = String(set[key] ?? '').trim();
    if (!value || (set.to_failure && (key === 'reps' || key === 'rir'))) return [];
    if (key === 'reps') return [value + ' reps'];
    if (key === 'percent_1rm') return [value.replace(/%$/, '') + '% 1RM'];
    return [label + ' ' + value];
  });
  if (set.to_failure) fields.unshift('To failure');
  return fields.join(' · ');
}

export function describeExerciseSets(exercise) {
  const rows = exercise.set_prescriptions || [];
  if (rows.length === 1) return [getSetCount(exercise) + ' sets · ' + (describeSetPrescription(rows[0]) || 'No target specified')];
  return rows.map((set, index) => 'Set ' + (index + 1) + ' · ' + (describeSetPrescription(set) || 'No target specified'));
}

export function getPrescribedLoadKg(exercise, index) {
  const weight = String(getSetPrescription(exercise, index).weight ?? '').trim();
  if (!exercise.set_prescriptions?.length) return Number.parseFloat(weight) || 0;
  const match = weight.match(/^(\d+(?:[.,]\d+)?|\.\d+)\s*(kg|lbs?)?$/i);
  if (!match) return 0;
  const load = Number(match[1].replace(',', '.'));
  return match[2]?.toLowerCase().startsWith('lb') ? Math.round(load * 45.359237) / 100 : load;
}
