import { TableSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { StatusBadge } from '@/components/StatusBadge';
import { floorLabel, formatCalendarDate } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import type { Filters } from './types';

export default function OverdueTab({ filters }: { filters: Filters }) {
  const report = useFetch(
    () => apiServices.overdue({ from: filters.from, to: filters.to, room_id: filters.roomId, user_id: filters.userId }),
    [filters.from, filters.to, filters.roomId, filters.userId],
  );

  return (
    <div className="card overflow-hidden">
      {report.loading ? (
        <TableSkeleton rows={8} cols={5} />
      ) : report.error ? (
        <ErrorState message={report.error} onRetry={() => report.reload()} />
      ) : !report.data || report.data.data.length === 0 ? (
        <EmptyState title="Nothing overdue 🎉" message="Every scheduled cleaning in this period was completed inside its window." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-slate-200 px-4 py-3 text-sm dark:border-slate-800">
            <span>
              <strong className="text-red-600">{report.data.total_overdue}</strong> missed
            </span>
            <span className="text-slate-500">of {report.data.total_scheduled} scheduled cleanings</span>
            <span className="text-slate-500">
              {formatCalendarDate(report.data.period.from)} → {formatCalendarDate(report.data.period.to)}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-900/60">
                <tr>
                  <th className="th">Date</th>
                  <th className="th">Room</th>
                  <th className="th">Window</th>
                  <th className="th">Assigned to</th>
                  <th className="th">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {report.data.data.map((o) => (
                  <tr key={`${o.schedule_id}-${o.date}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="td whitespace-nowrap">{formatCalendarDate(o.date)}</td>
                    <td className="td">
                      <span className="font-medium text-slate-900 dark:text-white">{o.room_name}</span>
                      <span className="ml-1 text-slate-500">· {floorLabel(o.floor)}</span>
                    </td>
                    <td className="td whitespace-nowrap tabular-nums">
                      {o.window_start}–{o.window_end}
                    </td>
                    <td className="td">{o.staff_name ?? '—'}</td>
                    <td className="td">
                      <StatusBadge status={o.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
