import { Children, isValidElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import SetPrescriptionEditor from '@/components/plan/SetPrescriptionEditor';
import { describeExerciseSets, getPrescribedLoadKg, getSetPrescription } from '@/lib/setPrescription';

vi.mock('@/lib/utils', () => ({ cn: (...values) => values.filter(Boolean).join(' ') }));

function findControl(tree, predicate) {
  if (!isValidElement(tree)) return undefined;
  if (predicate(tree)) return tree;
  return Children.toArray(tree.props.children)
    .map((child) => findControl(child, predicate))
    .find(Boolean);
}

describe('set prescriptions', () => {
  it('starts from the exercise defaults, allows a one-set change, and copies that set to all', () => {
    let exercise = { sets: 3, reps: '10', weight: '20 kg', tempo: '3-1-1-0', rest: '90 s' };
    const render = () => SetPrescriptionEditor({
      exercise,
      onChange: (changes) => { exercise = { ...exercise, ...changes }; },
    });
    const button = (label) => findControl(render(), (element) => typeof element.props.onClick === 'function' &&
      Children.toArray(element.props.children).join('') === label);

    button('Customise each set').props.onClick();
    expect(exercise.set_prescriptions.map((set) => set.reps)).toEqual(['10', '10', '10']);
    expect(exercise.set_prescriptions[0]).not.toBe(exercise.set_prescriptions[1]);

    const secondSet = () => findControl(render(), (element) => element.type === 'fieldset' &&
      Children.toArray(element.props.children)[0].props.children === 'Set 2');
    findControl(secondSet(), (element) => element.props.placeholder === '20 kg').props.onChange({ target: { value: '25 kg' } });
    findControl(secondSet(), (element) => element.props.type === 'checkbox').props.onChange({ target: { checked: true } });
    expect(exercise.set_prescriptions.map((set) => set.weight)).toEqual(['20 kg', '25 kg', '20 kg']);
    expect(describeExerciseSets(exercise)[1]).toBe('Set 2 · To failure · Weight 25 kg · Tempo 3-1-1-0 · Rest 90 s');

    button('Copy set 2 to all').props.onClick();
    expect(exercise.sets).toBe(3);
    expect(exercise.set_prescriptions).toHaveLength(1);
    expect(getSetPrescription(exercise, 2)).toMatchObject({ weight: '25 kg', to_failure: true });
  });

  it('keeps old exercise prescriptions readable and interprets explicit load separately from %1RM', () => {
    expect(getSetPrescription({ sets: 2, reps: '8' }, 1)).toMatchObject({ reps: '8' });
    const exercise = { sets: 3, set_prescriptions: [{ weight: '100 lb', percent_1rm: '75' }] };
    expect(getPrescribedLoadKg(exercise, 2)).toBe(45.36);
    expect(describeExerciseSets(exercise)).toEqual(['3 sets · Weight 100 lb · 75% 1RM']);
    expect(getPrescribedLoadKg({ set_prescriptions: [{ percent_1rm: '75' }] }, 0)).toBe(0);
  });
});
