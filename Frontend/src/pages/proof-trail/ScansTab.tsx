import { Camera, Eye } from 'lucide-react';
import { useEffect, useState } from 'react';
import Button from '@/components/Button';
import Modal from '@/components/Modal';
import Pagination from '@/components/Pagination';
import { TableSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { Badge } from '@/components/StatusBadge';
import { checklistSummary, floorLabel, formatDateTime } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import type { ScanView } from '@/types/api';
import type { Filters } from './types';

const PAGE_SIZE = 15;

export default function ScansTab({ filters }: { filters: Filters }) {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ScanView | null>(null);

  useEffect(() => setPage(1), [filters.from, filters.to, filters.roomId, filters.userId]);

  const scans = useFetch(
    (signal) =>
      apiServices.scans(
        { page, limit: PAGE_SIZE, from: filters.from, to: filters.to, room_id: filters.roomId, user_id: filters.userId },
        signal,
      ),
    [page, filters.from, filters.to, filters.roomId, filters.userId],
  );

  return (
    <div className="card overflow-hidden">
      {scans.loading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : scans.error ? (
        <ErrorState message={scans.error} onRetry={() => scans.reload()} />
      ) : !scans.data || scans.data.data.length === 0 ? (
        <EmptyState title="No cleanings found" message="No scans match the selected room, staff and period." />
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900/60">
                <tr>
                  <th className="th">Scanned at</th>
                  <th className="th">Room</th>
                  <th className="th">Staff</th>
                  <th className="th">Checklist</th>
                  <th className="th">Photo</th>
                  <th className="th" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {scans.data.data.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="td whitespace-nowrap tabular-nums">{formatDateTime(s.scanned_at)}</td>
                    <td className="td">
                      <span className="font-medium text-slate-900 dark:text-white">{s.room?.name ?? '—'}</span>
                      {s.room && <span className="ml-1 text-slate-500">· {floorLabel(s.room.floor)}</span>}
                    </td>
                    <td className="td">{s.staff?.name ?? '—'}</td>
                    <td className="td">{checklistSummary(s.checklist)}</td>
                    <td className="td">{s.has_photo ? <Badge tone="green">Photo</Badge> : <Badge>None</Badge>}</td>
                    <td className="td text-right">
                      <Button variant="ghost" size="sm" onClick={() => setSelected(s)} aria-label="View scan details">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination meta={scans.data.pagination} onPage={setPage} />
        </>
      )}

      <Modal open={!!selected} onClose={() => setSelected(null)} title="Cleaning proof" size="md">
        {selected && (
          <div className="space-y-4 text-sm">
            <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-2">
              <dt className="text-slate-500">Room</dt>
              <dd>{selected.room ? `${selected.room.name} · ${floorLabel(selected.room.floor)}` : '—'}</dd>
              <dt className="text-slate-500">Staff</dt>
              <dd>{selected.staff?.name ?? '—'}</dd>
              <dt className="text-slate-500">Scanned at</dt>
              <dd>{formatDateTime(selected.scanned_at)}</dd>
              <dt className="text-slate-500">Synced at</dt>
              <dd>{formatDateTime(selected.synced_at)}</dd>
              <dt className="text-slate-500">Scan ID</dt>
              <dd className="break-all font-mono text-xs">{selected.id}</dd>
            </dl>

            {selected.checklist && selected.checklist.length > 0 && (
              <ul className="space-y-1 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                {selected.checklist.map((c, i) => (
                  <li key={i} className="flex items-center gap-2">
                    <span className={c.done ? 'text-emerald-600' : 'text-slate-400'}>{c.done ? '✔' : '○'}</span>
                    <span>{c.item}</span>
                  </li>
                ))}
              </ul>
            )}

            {selected.photo_url ? (
              <a href={selected.photo_url} target="_blank" rel="noopener noreferrer" className="block">
                <img src={selected.photo_url} alt="Proof of cleaning" referrerPolicy="no-referrer" className="max-h-80 w-full rounded-lg object-contain ring-1 ring-slate-200 dark:ring-slate-700" />
                <span className="mt-1 inline-flex items-center gap-1 text-xs text-brand-600">
                  <Camera className="h-3 w-3" /> Open full size (link expires shortly)
                </span>
              </a>
            ) : (
              <p className="text-slate-500">No photo was attached to this cleaning.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
