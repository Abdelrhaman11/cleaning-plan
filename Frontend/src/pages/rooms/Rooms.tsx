import { CalendarClock, Pencil, Plus, QrCode, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import Button from '@/components/Button';
import Input, { Select } from '@/components/Input';
import PageHeader from '@/components/PageHeader';
import { Skeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { Badge } from '@/components/StatusBadge';
import { floorLabel } from '@/helpers/format';
import { describeSchedule } from '@/helpers/schedule';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import type { Room } from '@/types/api';
import QrModal from './QrModal';
import RoomFormModal from './RoomFormModal';
import SchedulesModal from './SchedulesModal';

export default function Rooms() {
  const rooms = useFetch(() => apiServices.rooms(), []);
  const staff = useFetch(() => apiServices.users('staff'), []);

  const [search, setSearch] = useState('');
  const [floor, setFloor] = useState('all');
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('all');

  const [formRoom, setFormRoom] = useState<Room | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [qrRoomId, setQrRoomId] = useState<string | null>(null);
  const [scheduleRoomId, setScheduleRoomId] = useState<string | null>(null);

  const list = useMemo(() => rooms.data ?? [], [rooms.data]);
  const floors = useMemo(() => [...new Set(list.map((r) => r.floor))].sort((a, b) => a - b), [list]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return list.filter(
      (r) =>
        (!q || r.name.toLowerCase().includes(q)) &&
        (floor === 'all' || r.floor === Number(floor)) &&
        (status === 'all' || (status === 'active' ? r.is_active : !r.is_active)),
    );
  }, [list, search, floor, status]);

  // modals always read the freshest room from the list
  const qrRoom = list.find((r) => r.id === qrRoomId) ?? null;
  const scheduleRoom = list.find((r) => r.id === scheduleRoomId) ?? null;
  const staffName = (id: string) => staff.data?.find((s) => s.id === id)?.name ?? 'Unknown';

  function openForm(room: Room | null) {
    setFormRoom(room);
    setFormOpen(true);
  }

  return (
    <>
      <PageHeader
        title="Rooms & Schedules"
        description="Create rooms, print their unique QR codes and assign cleaning schedules to staff."
        actions={
          <Button onClick={() => openForm(null)}>
            <Plus className="h-4 w-4" /> New room
          </Button>
        }
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-[1fr_10rem_10rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input aria-label="Search rooms" placeholder="Search rooms…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select aria-label="Filter by floor" value={floor} onChange={(e) => setFloor(e.target.value)}>
          <option value="all">All floors</option>
          {floors.map((f) => (
            <option key={f} value={f}>
              {floorLabel(f)}
            </option>
          ))}
        </Select>
        <Select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
      </div>

      {rooms.loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card space-y-3 p-5">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      ) : rooms.error ? (
        <div className="card">
          <ErrorState message={rooms.error} onRetry={() => rooms.reload()} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card">
          <EmptyState
            title={list.length === 0 ? 'No rooms yet' : 'No rooms match your filters'}
            message={list.length === 0 ? 'Create your first room to generate its QR code.' : 'Try a different search or clear the filters.'}
            action={list.length === 0 ? <Button onClick={() => openForm(null)}>Create a room</Button> : undefined}
          />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((room) => {
            const active = room.schedules.filter((s) => s.is_active);
            return (
              <article key={room.id} className="card flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">{room.name}</h3>
                    <p className="text-sm text-slate-500 dark:text-slate-400">{floorLabel(room.floor)}</p>
                  </div>
                  <Badge tone={room.is_active ? 'green' : 'slate'}>{room.is_active ? 'Active' : 'Inactive'}</Badge>
                </div>

                <div className="mt-4 flex-1 space-y-1.5">
                  {active.length === 0 ? (
                    <p className="text-sm text-slate-400">No active schedule</p>
                  ) : (
                    active.slice(0, 3).map((s) => (
                      <div key={s.id} className="rounded-lg bg-slate-50 px-3 py-2 text-xs dark:bg-slate-800/60">
                        <p className="font-medium text-slate-700 dark:text-slate-200">{describeSchedule(s)}</p>
                        <p className="text-slate-500 dark:text-slate-400">{staffName(s.assigned_to)}</p>
                      </div>
                    ))
                  )}
                  {active.length > 3 && <p className="text-xs text-slate-400">+{active.length - 3} more</p>}
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setQrRoomId(room.id)}>
                    <QrCode className="h-4 w-4" /> QR
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => setScheduleRoomId(room.id)}>
                    <CalendarClock className="h-4 w-4" /> Plan
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => openForm(room)}>
                    <Pencil className="h-4 w-4" /> Edit
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <RoomFormModal open={formOpen} room={formRoom} onClose={() => setFormOpen(false)} onSaved={(_room, created) => { rooms.reload(true); if (created) setQrRoomId(_room.id); }} />
      <QrModal room={qrRoom} onClose={() => setQrRoomId(null)} onRegenerated={() => rooms.reload(true)} />
      <SchedulesModal room={scheduleRoom} staff={staff.data ?? []} onClose={() => setScheduleRoomId(null)} onChanged={() => rooms.reload(true)} />
    </>
  );
}
