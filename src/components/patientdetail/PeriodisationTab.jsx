import React, { useId, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { addDays, format, parseISO } from 'date-fns';
import { ArrowLeft, ArrowRight, CalendarRange, ChevronLeft, ChevronRight, Plus, Undo2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { getPeriodisationPlacement, PERIODISATION_STREAMS, periodisationWeekStart, shiftPeriodisationWeek } from '@/lib/periodisation';
import { cn } from '@/lib/utils';
import { createPageUrl } from '@/utils';

const WINDOW_WEEKS = 12;
const dateLabel = (date) => format(parseISO(date), 'd MMM yyyy');
const endOfBlock = (block) => format(addDays(parseISO(shiftPeriodisationWeek(block.week_start, block.duration_weeks)), -1), 'yyyy-MM-dd');

function BlockEditor({ draft, setDraft, plans, saving, error, onSave, onDelete, onClose }) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const streamList = useId();
  const update = (event) => {
    const { name, value } = event.target;
    setDraft((current) => ({ ...current, [name]: value }));
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
      <DialogContent className="performance-shell max-h-[90dvh] overflow-y-auto border-white/10 bg-[#1c1b22] text-white">
        <DialogHeader>
          <DialogTitle>{draft.id ? 'Edit training block' : 'Add training block'}</DialogTitle>
          <DialogDescription className="text-zinc-300">Blocks start on the Monday of the selected week.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(event) => { event.preventDefault(); onSave(draft); }} className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span>Training stream</span>
            <Input name="stream" value={draft.stream} onChange={update} list={streamList} placeholder="Choose or enter a stream" required maxLength={60} />
            <datalist id={streamList}>{PERIODISATION_STREAMS.map(({ name }) => <option key={name} value={name} />)}</datalist>
          </label>
          <label className="block space-y-1 text-sm">
            <span>Block name</span>
            <Input name="title" value={draft.title} onChange={update} required maxLength={100} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="min-w-0 space-y-1 text-sm">
              <span>Start week</span>
              <Input type="date" name="week_start" value={draft.week_start} onChange={update} required />
            </label>
            <label className="min-w-0 space-y-1 text-sm">
              <span>Duration in weeks</span>
              <Input type="number" name="duration_weeks" min="1" max="104" step="1" value={draft.duration_weeks} onChange={update} required />
            </label>
          </div>
          <label className="block space-y-1 text-sm">
            <span>Goal</span>
            <Textarea name="goal" value={draft.goal} onChange={update} rows={2} maxLength={2000} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Progression criteria</span>
            <Textarea name="progression_criteria" value={draft.progression_criteria} onChange={update} rows={2} maxLength={2000} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Review date</span>
            <Input type="date" name="review_date" value={draft.review_date} onChange={update} />
          </label>
          <label className="block space-y-1 text-sm">
            <span>Linked exercise plan</span>
            <select name="plan_id" value={draft.plan_id} onChange={update} className="h-10 w-full rounded-md border border-white/15 bg-[#25242c] px-3">
              <option value="">No linked plan</option>
              {draft.plan_id && !plans.some((plan) => plan.id === draft.plan_id) && <option value={draft.plan_id}>Previously linked plan</option>}
              {plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.title}</option>)}
            </select>
          </label>
          {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
          {confirmDelete && <p className="text-sm text-rose-200">Remove this block from the patient’s roadmap?</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {draft.id && (confirmDelete ? (
              <Button type="button" variant="destructive" disabled={saving} onClick={() => onDelete(draft.id)}>Confirm removal</Button>
            ) : (
              <Button type="button" variant="ghost" className="text-rose-300" disabled={saving} onClick={() => setConfirmDelete(true)}>Remove block</Button>
            ))}
            <div className="ml-auto flex gap-2">
              <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save block'}</Button>
            </div>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function PeriodisationTab({ patient, plans, activePlan }) {
  const queryClient = useQueryClient();
  const [windowWeek, setWindowWeek] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [lastMove, setLastMove] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);
  const scrollRef = useRef(null);
  const firstColumnRef = useRef(null);
  const gesture = useRef(null);
  const skipClick = useRef(false);

  const queryKey = ['periodisation', patient.clinic_id, patient.id];
  const entity = base44.entities.PeriodisationBlock;
  const scope = { clinic_id: patient.clinic_id, patient_id: patient.id };
  const { data: blocks = [], isPending, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => entity.filter(scope, 'week_start'),
    enabled: Boolean(patient.clinic_id && patient.id),
  });

  const currentWeek = periodisationWeekStart(new Date());
  const firstWeek = windowWeek || blocks[0]?.week_start || (activePlan?.start_date ? periodisationWeekStart(activePlan.start_date) : currentWeek);
  const selected = blocks.find((block) => block.id === selectedId);
  const linkedPlan = selected && plans.find((plan) => plan.id === selected.plan_id);
  const streams = [...new Set([...PERIODISATION_STREAMS.map(({ name }) => name), ...blocks.map((block) => block.stream)])];

  function reveal(block) {
    if (!getPeriodisationPlacement(block, firstWeek, WINDOW_WEEKS)) setWindowWeek(block.week_start);
  }

  const save = useMutation({
    mutationFn: async ({ kind, block, patch, id }) => {
      if (kind === 'remove') {
        await entity.delete(id);
        return { id };
      }
      if (kind === 'undo') {
        const [latest] = await entity.filter({ ...scope, id: block.id });
        if (!latest || latest.week_start !== block.week_start || latest?.duration_weeks !== block.duration_weeks) {
          throw new Error('The block changed after your move. Refresh the roadmap before moving it again.');
        }
      }
      return id ? entity.update(id, patch) : entity.create({ ...scope, ...patch });
    },
    onSuccess: (saved, { kind, block }) => {
      queryClient.setQueryData(queryKey, (current = []) => {
        const remaining = current.filter(({ id }) => id !== saved.id);
        if (kind !== 'remove') remaining.push(saved);
        return remaining.sort((a, b) => a.week_start.localeCompare(b.week_start));
      });
      setWindowWeek(firstWeek);
      if (kind === 'move') {
        setLastMove({ id: saved.id, from: block.week_start, to: saved.week_start, duration: saved.duration_weeks });
      } else if (kind === 'undo' || lastMove?.id === saved.id) {
        setLastMove(null);
      }
      if (kind !== 'remove') reveal(saved);
      setSelectedId(kind === 'remove' ? null : saved.id);
      setNotice(kind === 'move' ? saved.title + ' moved to the week of ' + dateLabel(saved.week_start) + '.'
        : kind === 'undo' ? 'Previous dates restored.' : kind === 'remove' ? 'Block removed.' : 'Block saved.');
      setDraft(null);
      queryClient.invalidateQueries({ queryKey });
    },
    onError: (failure, { kind }) => setError(kind === 'undo' && failure?.message?.startsWith('The block changed')
      ? failure.message : 'Could not save the change. Please try again.'),
  });

  function applyChange(change) {
    if (save.isPending) return;
    setError('');
    setNotice('');
    save.mutate(change);
  }

  function move(block, offset) {
    if (!offset) return;
    setSelectedId(block.id);
    applyChange({ kind: 'move', block, id: block.id, patch: { week_start: shiftPeriodisationWeek(block.week_start, offset) } });
  }

  function undoMove() {
    const block = blocks.find(({ id }) => id === lastMove?.id);
    if (!lastMove || !block || block.week_start !== lastMove.to || block.duration_weeks !== lastMove.duration) {
      setError('The block changed after your move. Refresh the roadmap before moving it again.');
      setLastMove(null);
      return;
    }
    applyChange({ kind: 'undo', block, id: block.id, patch: { week_start: lastMove.from } });
  }

  function openEditor(block) {
    setError('');
    setDraft({
      id: block?.id,
      stream: block?.stream || '',
      title: block?.title || '',
      week_start: block?.week_start || (getPeriodisationPlacement({ week_start: currentWeek, duration_weeks: 1 }, firstWeek, WINDOW_WEEKS) ? currentWeek : firstWeek),
      duration_weeks: block?.duration_weeks || 1,
      goal: block?.goal || '',
      progression_criteria: block?.progression_criteria || '',
      review_date: block?.review_date || '',
      plan_id: block ? block.plan_id || '' : activePlan?.id || '',
    });
  }

  function saveDraft(data) {
    if (!data.title.trim() || !data.stream.trim()) {
      setError('Enter a training stream and block name.');
      return;
    }
    const { id, ...fields } = data;
    applyChange({ kind: 'save', id, patch: {
      ...fields,
      title: fields.title.trim(),
      stream: fields.stream.trim(),
      goal: fields.goal.trim(),
      progression_criteria: fields.progression_criteria.trim(),
      review_date: fields.review_date || null,
      week_start: periodisationWeekStart(fields.week_start),
      duration_weeks: Number(fields.duration_weeks),
    } });
  }

  function startDrag(event, block) {
    if (!event.isPrimary || event.button !== 0 || save.isPending) return;
    const width = firstColumnRef.current?.getBoundingClientRect().width;
    if (!width) return;
    skipClick.current = false;
    gesture.current = { id: block.id, pointer: event.pointerId, x: event.clientX, scroll: scrollRef.current.scrollLeft, width, offset: 0, active: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function updateDrag(event) {
    const current = gesture.current;
    if (current?.pointer !== event.pointerId) return;
    const dx = event.clientX - current.x + scrollRef.current.scrollLeft - current.scroll;
    if (!current.active && Math.abs(dx) < 7) return;
    current.active = true;
    current.offset = Math.round(dx / current.width);
    setDragPreview({ id: current.id, offset: current.offset, pixels: current.offset * current.width });
  }

  function stopDrag(event, block, commit) {
    const current = gesture.current;
    if (current?.pointer !== event.pointerId) return;
    gesture.current = null;
    setDragPreview(null);
    if (commit && current.active) {
      skipClick.current = true;
      move(block, current.offset);
    }
  }

  if (!patient.clinic_id || isError) return (
    <div className="space-y-2 rounded-xl border border-white/10 p-5 text-sm text-zinc-200">
      <p role="alert">The periodisation roadmap could not be loaded.</p>
      {patient.clinic_id && <Button type="button" variant="outline" onClick={() => refetch()}>Try again</Button>}
    </div>
  );

  const weeks = Array.from({ length: WINDOW_WEEKS }, (_, index) => shiftPeriodisationWeek(firstWeek, index));
  const gridStyle = { gridTemplateColumns: '10rem repeat(' + WINDOW_WEEKS + ', minmax(3.85rem, 1fr))' };

  return (
    <section aria-labelledby="periodisation-heading" className="space-y-4 rounded-2xl border border-white/10 bg-[#191820] p-3 text-zinc-100 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="periodisation-heading" className="flex items-center gap-2 text-xl font-bold"><CalendarRange className="h-5 w-5 text-violet-300" /> Rehab roadmap</h2>
          <p className="mt-1 text-sm text-zinc-300">Drag a block to reschedule it, or select it to move one week at a time.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={!lastMove || save.isPending} onClick={undoMove}><Undo2 className="mr-1 h-4 w-4" /> Undo last move</Button>
          <Button type="button" size="sm" disabled={isPending || save.isPending} onClick={() => openEditor()}><Plus className="mr-1 h-4 w-4" /> Add block</Button>
        </div>
      </div>

      {isPending ? <p role="status" className="text-sm text-zinc-300">Loading roadmap…</p> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" aria-label="Show four earlier weeks" onClick={() => setWindowWeek(shiftPeriodisationWeek(firstWeek, -4))}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="text-xs font-semibold text-zinc-200">{format(parseISO(firstWeek), 'd MMM yyyy')} – {format(addDays(parseISO(weeks.at(-1)), 6), 'd MMM yyyy')}</span>
              <Button type="button" variant="ghost" size="icon" aria-label="Show four later weeks" onClick={() => setWindowWeek(shiftPeriodisationWeek(firstWeek, 4))}><ChevronRight className="h-4 w-4" /></Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setWindowWeek(currentWeek)}>This week</Button>
            </div>
            {blocks.length > 0 && (
              <label className="flex max-w-full items-center gap-2 text-xs text-zinc-300">
                Find a block
                <select className="min-w-0 max-w-52 rounded-md border border-white/15 bg-[#25242c] p-2 text-white" value={selectedId || ''} onChange={(event) => {
                  const block = blocks.find(({ id }) => id === event.target.value);
                  setSelectedId(block?.id || null);
                  if (block) reveal(block);
                }}>
                  <option value="">Select a block</option>
                  {blocks.map((block) => <option key={block.id} value={block.id}>{block.title} · {format(parseISO(block.week_start), 'd MMM')}</option>)}
                </select>
              </label>
            )}
          </div>

          <div ref={scrollRef} tabIndex={0} aria-label="Scrollable periodisation timeline" className="overflow-x-auto rounded-xl border border-white/10">
            <div className="min-w-[900px]">
              <div className="grid bg-[#252231]" style={gridStyle}>
                <span className="sticky left-0 z-20 col-start-1 row-start-1 bg-[#252231] p-3 text-xs font-semibold text-zinc-200">Training stream</span>
                {weeks.map((week, index) => (
                  <span key={week} ref={index === 0 ? firstColumnRef : null} style={{ gridColumnStart: index + 2 }} className={cn('row-start-1 border-l border-white/10 py-3 text-center text-xs', week === currentWeek ? 'font-bold text-lime-200' : 'text-zinc-300')}>
                    {format(parseISO(week), 'd MMM')}
                  </span>
                ))}
              </div>
              {streams.map((stream) => {
                const entries = blocks.filter((block) => block.stream === stream).map((block) => ({
                  block, placement: getPeriodisationPlacement(block, firstWeek, WINDOW_WEEKS),
                })).filter(({ placement }) => placement);
                const style = PERIODISATION_STREAMS.find(({ name }) => name === stream)?.style || 'border-fuchsia-400/50 bg-fuchsia-950 text-fuchsia-100';
                return (
                  <div key={stream} className="border-t border-white/10 bg-[#201d29]">
                    {(entries.length ? entries : [{ block: null }]).map(({ block, placement }, index) => {
                      const dragging = block && dragPreview?.id === block.id;
                      const projectedWeek = dragging && shiftPeriodisationWeek(block.week_start, dragPreview.offset);
                      return (
                        <div key={block?.id || stream} className="grid min-h-12 items-center" style={gridStyle}>
                          <span className="sticky left-0 z-20 col-start-1 row-start-1 flex h-full items-center bg-[#201d29] px-3 text-xs font-semibold">{index === 0 ? stream : ''}</span>
                          {weeks.map((week, weekIndex) => <span key={week} aria-hidden="true" style={{ gridColumnStart: weekIndex + 2 }} className={cn('row-start-1 h-full border-l border-white/10', week === currentWeek && 'bg-lime-300/5')} />)}
                          {block && (
                            <button
                              type="button"
                              aria-label={block.title + ', ' + dateLabel(block.week_start) + ' to ' + dateLabel(endOfBlock(block))}
                              aria-pressed={selectedId === block.id}
                              title={block.title}
                              onClick={(event) => {
                                if (skipClick.current && event.detail) { skipClick.current = false; return; }
                                setSelectedId(block.id);
                              }}
                              onPointerDown={(event) => startDrag(event, block)}
                              onPointerMove={updateDrag}
                              onPointerUp={(event) => stopDrag(event, block, true)}
                              onPointerCancel={(event) => stopDrag(event, block, false)}
                              onLostPointerCapture={(event) => stopDrag(event, block, false)}
                              onKeyDown={(event) => {
                                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                                event.preventDefault();
                                move(block, event.key === 'ArrowLeft' ? -1 : 1);
                              }}
                              style={{ gridColumn: (placement.start + 2) + ' / ' + (placement.end + 2), transform: dragging ? 'translateX(' + dragPreview.pixels + 'px)' : undefined }}
                              className={cn('relative z-10 row-start-1 mx-1 min-h-8 min-w-0 cursor-grab touch-pan-y select-none truncate rounded-md border px-2 text-left text-xs font-bold outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white', style, selectedId === block.id && 'ring-1 ring-white', dragging && 'cursor-grabbing opacity-90 ring-2 ring-violet-200')}
                            >
                              {dragging ? format(parseISO(projectedWeek), 'd MMM') + ' · ' : placement.clippedStart ? '‹ ' : ''}{block.title}{placement.clippedEnd ? ' ›' : ''}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
          {blocks.length === 0 && <p className="text-sm text-zinc-300">Add the first block to plan this patient’s rehabilitation.</p>}

          {selected && (
            <div className="space-y-3 rounded-xl border border-violet-300/25 bg-[#241e31] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{selected.title}</h3>
                  <p className="text-xs text-zinc-300">{dateLabel(selected.week_start)} – {dateLabel(endOfBlock(selected))} · {selected.duration_weeks} {selected.duration_weeks === 1 ? 'week' : 'weeks'}</p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button type="button" variant="outline" size="sm" disabled={save.isPending} onClick={() => move(selected, -1)}><ArrowLeft className="mr-1 h-3.5 w-3.5" /> 1 week earlier</Button>
                  <Button type="button" variant="outline" size="sm" disabled={save.isPending} onClick={() => move(selected, 1)}>1 week later <ArrowRight className="ml-1 h-3.5 w-3.5" /></Button>
                  <Button type="button" variant="outline" size="sm" disabled={save.isPending} onClick={() => openEditor(selected)}>Edit block</Button>
                </div>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                {selected.goal && <div><dt className="text-xs text-zinc-400">Goal</dt><dd className="whitespace-pre-wrap break-words">{selected.goal}</dd></div>}
                {selected.progression_criteria && <div><dt className="text-xs text-zinc-400">Progression criteria</dt><dd className="whitespace-pre-wrap break-words">{selected.progression_criteria}</dd></div>}
                {selected.review_date && <div><dt className="text-xs text-zinc-400">Review date</dt><dd>{dateLabel(selected.review_date)}</dd></div>}
                {linkedPlan && <div><dt className="text-xs text-zinc-400">Linked exercise plan</dt><dd><Link className="text-violet-200 underline underline-offset-4" to={createPageUrl('EditPlan?id=' + encodeURIComponent(linkedPlan.id))}>{linkedPlan.title}</Link></dd></div>}
              </dl>
            </div>
          )}
        </>
      )}
      {error && !draft && <p role="alert" className="text-sm text-rose-300">{error}</p>}
      <p role="status" className="text-sm text-zinc-300">{save.isPending && !draft ? 'Saving changes…' : notice}</p>
      {draft && <BlockEditor draft={draft} setDraft={setDraft} plans={plans} saving={save.isPending} error={error} onSave={saveDraft} onDelete={(id) => applyChange({ kind: 'remove', id })} onClose={() => { setDraft(null); setError(''); }} />}
    </section>
  );
}
