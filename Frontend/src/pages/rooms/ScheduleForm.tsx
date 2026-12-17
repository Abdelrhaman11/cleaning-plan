import { useState, type FormEvent } from 'react';
import Button from '@/components/Button';
import Input, { Select } from '@/components/Input';
import { DAY_NAMES, FREQUENCY_LABELS } from '@/helpers/schedule';
import { trimTime } from '@/helpers/format';
import type { Profile, Schedule, ScheduleFrequency, ScheduleInput } from '@/types/api';

interface Props {
  staff: Profile[];
  /** null = new schedule */
  schedule: Schedule | null;
  saving: boolean;
  onSubmit: (input: ScheduleInput) => void;
  onCancel: () => void;
}

export default function ScheduleForm({ staff, schedule, saving, onSubmit, onCancel }: Props) {
  const [assignedTo, setAssignedTo] = useState(schedule?.assigned_to ?? '');
  const [frequency, setFrequency] = useState<ScheduleFrequency>(schedule?.frequency ?? 'daily');
  const [days, setDays] = useState<number[]>(schedule?.days_of_week ?? [1, 2, 3, 4, 5]);
  const [start, setStart] = useState(trimTime(schedule?.window_start ?? '08:00:00'));
  const [end, setEnd] = useState(trimTime(schedule?.window_end ?? '10:00:00'));
  const [errors, setErrors] = useState<Record<string, string>>({});

  function toggleDay(d: number) {
    setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort()));
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    if (!assignedTo) next.assignedTo = 'Choose a staff member';
    if (!start) next.start = 'Required';
    if (!end) next.end = 'Required';
    if (start && end && end <= start) next.end = 'Must be later than the start time';
    if (frequency === 'weekly' && days.length === 0) next.days = 'Pick at least one day';
    setErrors(next);
    if (Object.keys(next).length) return;

    onSubmit({
      assigned_to: assignedTo,
      frequency,
      ...(frequency === 'weekly' ? { days_of_week: days } : {}),
      window_start: start,
      window_end: end,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-brand-200 bg-brand-50/40 p-4 dark:border-brand-900 dark:bg-brand-950/20">
      <p className="text-sm font-semibold text-slate-900 dark:text-white">{schedule ? 'Edit schedule' : 'New schedule'}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Assigned staff" value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} error={errors.assignedTo}>
          <option value="">Select…</option>
          {staff.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select label="Frequency" value={frequency} onChange={(e) => setFrequency(e.target.value as ScheduleFrequency)}>
          {(Object.keys(FREQUENCY_LABELS) as ScheduleFrequency[]).map((f) => (
            <option key={f} value={f}>
              {FREQUENCY_LABELS[f]}
            </option>
          ))}
        </Select>
        <Input label="Window starts" type="time" value={start} onChange={(e) => setStart(e.target.value)} error={errors.start} />
        <Input label="Window ends" type="time" value={end} onChange={(e) => setEnd(e.target.value)} error={errors.end} />
      </div>

      {frequency === 'weekly' && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-slate-700 dark:text-slate-300">Days</legend>
          <div className="flex flex-wrap gap-2">
            {DAY_NAMES.map((name, d) => (
              <button
                key={name}
                type="button"
                onClick={() => toggleDay(d)}
                aria-pressed={days.includes(d)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  days.includes(d)
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {name}
              </button>
            ))}
          </div>
          {errors.days && <p className="mt-1 text-xs text-red-600">{errors.days}</p>}
        </fieldset>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="secondary" size="sm" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" size="sm" loading={saving}>
          {schedule ? 'Save schedule' : 'Add schedule'}
        </Button>
      </div>
    </form>
  );
}
