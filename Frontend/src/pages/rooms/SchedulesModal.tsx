import { CalendarClock, Pencil, Plus, Power } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import { EmptyState } from '@/components/States';
import { Badge } from '@/components/StatusBadge';
import { getErrorMessage } from '@/helpers/errors';
import { floorLabel } from '@/helpers/format';
import { describeSchedule } from '@/helpers/schedule';
import { apiServices } from '@/services/api.service';
import type { Profile, Room, Schedule, ScheduleInput } from '@/types/api';
import ScheduleForm from './ScheduleForm';

interface Props {
  room: Room | null;
  staff: Profile[];
  onClose: () => void;
  onChanged: () => void;
}

export default function SchedulesModal({ room, staff, onClose, onChanged }: Props) {
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const staffName = (id: string) => staff.find((s) => s.id === id)?.name ?? 'Unknown staff';

  function close() {
    setEditing(null);
    onClose();
  }

  async function save(input: ScheduleInput) {
    if (!room) return;
    setSaving(true);
    try {
      if (editing && editing !== 'new') {
        await apiServices.updateSchedule(editing.id, {
          ...input,
          days_of_week: input.frequency === 'weekly' ? input.days_of_week : null,
        });
        toast.success('Schedule updated');
      } else {
        await apiServices.createSchedule(room.id, input);
        toast.success('Schedule added');
      }
      setEditing(null);
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save the schedule.'));
    } finally {
      setSaving(false);
    }
  }

  async function toggle(s: Schedule) {
    setBusyId(s.id);
    try {
      await apiServices.updateSchedule(s.id, { is_active: !s.is_active });
      toast.success(s.is_active ? 'Schedule deactivated' : 'Schedule activated');
      onChanged();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not update the schedule.'));
    } finally {
      setBusyId(null);
    }
  }

  const schedules = room ? [...room.schedules].sort((a, b) => a.window_start.localeCompare(b.window_start)) : [];

  return (
    <Modal
      open={!!room}
      onClose={close}
      size="lg"
      title={room ? `Schedules · ${room.name} (${floorLabel(room.floor)})` : 'Schedules'}
      footer={
        editing ? undefined : (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Add schedule
          </Button>
        )
      }
    >
      <div className="space-y-4">
        {editing && (
          <ScheduleForm
            key={editing === 'new' ? 'new' : editing.id}
            staff={staff}
            schedule={editing === 'new' ? null : editing}
            saving={saving}
            onSubmit={(i) => void save(i)}
            onCancel={() => setEditing(null)}
          />
        )}

        {schedules.length === 0 ? (
          <EmptyState title="No schedules yet" message="Add a schedule to assign this room to a staff member with a cleaning window." />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {schedules.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                <div className="flex min-w-0 items-start gap-3">
                  <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">{describeSchedule(s)}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Assigned to {staffName(s.assigned_to)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={s.is_active ? 'green' : 'slate'}>{s.is_active ? 'Active' : 'Inactive'}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => setEditing(s)} aria-label="Edit schedule">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="sm" loading={busyId === s.id} onClick={() => void toggle(s)} aria-label={s.is_active ? 'Deactivate schedule' : 'Activate schedule'}>
                    {busyId !== s.id && <Power className="h-4 w-4" />}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}
