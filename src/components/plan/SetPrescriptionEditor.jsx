import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getSetCount, getSetPrescription, setPrescriptionFields } from '@/lib/setPrescription';

function copyPrescription(set) {
  return {
    ...Object.fromEntries(setPrescriptionFields.map(({ key }) => [key, String(set[key] ?? '')])),
    to_failure: Boolean(set.to_failure),
  };
}

export default function SetPrescriptionEditor({ exercise, onChange }) {
  const count = getSetCount(exercise, 3);
  const individual = (exercise.set_prescriptions?.length || 0) > 1;
  const shared = copyPrescription(getSetPrescription(exercise));
  const rows = individual
    ? Array.from({ length: count }, (_, index) => copyPrescription(getSetPrescription(exercise, index)))
    : [shared];

  const save = (nextCount, nextRows) => {
    const first = nextRows[0];
    onChange({
      sets: nextCount,
      reps: first.to_failure ? 'To failure' : first.reps,
      weight: first.weight,
      tempo: first.tempo,
      hold: first.hold,
      rest: first.rest,
      duration: first.duration,
      rpe: first.rpe,
      set_prescriptions: nextRows,
    });
  };

  const changeCount = (event) => {
    const nextCount = getSetCount({ sets: event.target.value }, count);
    event.target.value = String(nextCount);
    if (nextCount === count) return;
    const nextRows = individual ? Array.from({ length: nextCount }, (_, index) => rows[index] || shared) : rows;
    save(nextCount, nextRows);
  };

  const updateRow = (index, key, value) => {
    save(count, rows.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: value } : row));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <label className="w-20 space-y-1 text-xs text-slate-600">
          <span>Sets</span>
          <Input
            key={count}
            type="number"
            min={1}
            max={100}
            defaultValue={count}
            onBlur={changeCount}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                event.currentTarget.blur();
              }
            }}
            className="h-8"
          />
        </label>
        {individual ? (
          <span className="pb-1.5 text-xs font-medium text-purple-700">Individual sets</span>
        ) : (
          <Button type="button" size="sm" variant="outline" disabled={count < 2}
            onClick={() => save(count, Array.from({ length: count }, () => ({ ...shared })))}>
            Customise each set
          </Button>
        )}
      </div>
      {rows.map((row, index) => (
        <fieldset key={index} className="min-w-0 rounded-lg border border-slate-200 px-2.5 pb-2.5">
          <legend className="px-1 text-xs font-medium text-slate-700">
            {individual ? 'Set ' + (index + 1) : 'Same for all sets'}
          </legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {setPrescriptionFields.map(({ key, label, example, inputMode }) => (
              <label key={key} className="min-w-0 space-y-1 text-xs text-slate-600">
                <span>{label}</span>
                <Input value={row[key]} placeholder={example} inputMode={inputMode}
                  disabled={row.to_failure && (key === 'reps' || key === 'rir')}
                  onChange={(event) => updateRow(index, key, event.target.value)}
                  className="h-8 px-2 text-xs" />
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={row.to_failure} className="h-4 w-4 accent-purple-600"
                onChange={(event) => updateRow(index, 'to_failure', event.target.checked)} />
              To failure
            </label>
            {individual && (
              <Button type="button" size="sm" variant="outline" className="h-7 text-xs"
                onClick={() => save(count, [row])}>
                Copy set {index + 1} to all
              </Button>
            )}
          </div>
        </fieldset>
      ))}
    </div>
  );
}
