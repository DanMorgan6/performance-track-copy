import { describeExerciseSets } from '@/lib/setPrescription';

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function renderSetPrescriptionHtml(exercise) {
  return describeExerciseSets(exercise)
    .map((line) => line.replace(/[&<>"']/g, (character) => htmlEntities[character]))
    .join('<br>');
}
