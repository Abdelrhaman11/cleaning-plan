import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/Button';
import Input from '@/components/Input';
import Modal from '@/components/Modal';
import { getErrorMessage } from '@/helpers/errors';
import { apiServices } from '@/services/api.service';
import type { Room } from '@/types/api';

interface Props {
  open: boolean;
  /** null = create a new room */
  room: Room | null;
  onClose: () => void;
  onSaved: (room: Room, created: boolean) => void;
}

export default function RoomFormModal({ open, room, onClose, onSaved }: Props) {
  const [name, setName] = useState('');
  const [floor, setFloor] = useState('1');
  const [active, setActive] = useState(true);
  const [errors, setErrors] = useState<{ name?: string; floor?: string }>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(room?.name ?? '');
    setFloor(String(room?.floor ?? 1));
    setActive(room?.is_active ?? true);
    setErrors({});
  }, [open, room]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const next: typeof errors = {};
    const trimmed = name.trim();
    const floorNumber = Number(floor);
    if (!trimmed) next.name = 'Room name is required';
    else if (trimmed.length > 100) next.name = 'Use at most 100 characters';
    if (floor.trim() === '' || !Number.isInteger(floorNumber) || floorNumber < -5 || floorNumber > 200) {
      next.floor = 'Enter a whole number between -5 and 200';
    }
    setErrors(next);
    if (Object.keys(next).length) return;

    setSaving(true);
    try {
      const saved = room
        ? await apiServices.updateRoom(room.id, { name: trimmed, floor: floorNumber, is_active: active })
        : await apiServices.createRoom({ name: trimmed, floor: floorNumber, is_active: active });
      toast.success(room ? 'Room updated' : 'Room created - its QR code is ready');
      onSaved(saved, !room);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not save the room.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={room ? 'Edit room' : 'New room'}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="room-form" loading={saving}>
            {room ? 'Save changes' : 'Create room'}
          </Button>
        </>
      }
    >
      <form id="room-form" onSubmit={submit} noValidate className="space-y-4">
        <Input label="Room name" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} placeholder="e.g. Meeting Room 201" maxLength={100} autoFocus />
        <Input label="Floor" type="number" inputMode="numeric" value={floor} onChange={(e) => setFloor(e.target.value)} error={errors.floor} hint="0 = ground floor, negative numbers = basements" />
        <label className="flex cursor-pointer items-center gap-3 text-sm text-slate-700 dark:text-slate-300">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
          Active (staff can scan this room)
        </label>
      </form>
    </Modal>
  );
}
