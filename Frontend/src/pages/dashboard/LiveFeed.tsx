import { Camera, Radio } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/Button';
import { Badge } from '@/components/StatusBadge';
import { EmptyState, ErrorState } from '@/components/States';
import { Skeleton } from '@/components/Skeleton';
import { checklistSummary, floorLabel, formatTime } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import { subscribeToScans, type FeedStatus } from '@/services/realtime.service';

interface Props {
  /** called whenever a new scan arrives so KPI cards can refresh too */
  onNewScan: () => void;
}

const statusBadge: Record<FeedStatus, { tone: 'green' | 'amber' | 'slate'; label: string }> = {
  live: { tone: 'green', label: 'Live' },
  connecting: { tone: 'amber', label: 'Connecting…' },
  offline: { tone: 'amber', label: 'Reconnecting…' },
  disabled: { tone: 'slate', label: 'Live updates off' },
};

export default function LiveFeed({ onNewScan }: Props) {
  const feed = useFetch((signal) => apiServices.scans({ page: 1, limit: 8 }, signal), []);
  const [status, setStatus] = useState<FeedStatus>('connecting');
  const [highlight, setHighlight] = useState<string | null>(null);
  const known = useRef<Set<string>>(new Set());
  const reloadRef = useRef(feed.reload);
  reloadRef.current = feed.reload;
  const onNewScanRef = useRef(onNewScan);
  onNewScanRef.current = onNewScan;

  // Supabase Realtime: a new row in `scans` -> refresh the feed (debounced) + KPIs
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = subscribeToScans(() => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        reloadRef.current(true);
        onNewScanRef.current();
      }, 400);
    }, setStatus);
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, []);

  // toast + highlight for scans that were not on screen before
  useEffect(() => {
    const rows = feed.data?.data;
    if (!rows) return;
    if (known.current.size === 0) {
      rows.forEach((r) => known.current.add(r.id));
      return;
    }
    const fresh = rows.filter((r) => !known.current.has(r.id));
    rows.forEach((r) => known.current.add(r.id));
    if (fresh.length) {
      setHighlight(fresh[0].id);
      toast(`${fresh[0].staff?.name ?? 'Staff'} cleaned ${fresh[0].room?.name ?? 'a room'}`, { icon: '🧹' });
      setTimeout(() => setHighlight(null), 4000);
    }
  }, [feed.data]);

  const badge = statusBadge[status];

  return (
    <div className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Live scan feed</h2>
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={() => feed.reload()}>
          Refresh
        </Button>
      </div>

      {feed.loading ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : feed.error ? (
        <ErrorState message={feed.error} onRetry={() => feed.reload()} />
      ) : !feed.data || feed.data.data.length === 0 ? (
        <EmptyState title="No scans yet" message="Cleanings will appear here the moment staff scan a room." />
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {feed.data.data.map((s) => (
            <li
              key={s.id}
              className={`flex items-center justify-between gap-3 px-5 py-3 transition-colors ${highlight === s.id ? 'bg-brand-50 dark:bg-brand-950/30' : ''}`}
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                  {s.room?.name ?? 'Unknown room'} <span className="font-normal text-slate-500">· {s.room ? floorLabel(s.room.floor) : ''}</span>
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">by {s.staff?.name ?? 'Unknown'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
                {s.has_photo && <Camera className="h-4 w-4 text-brand-600" aria-label="Photo attached" />}
                {s.checklist && <span>{checklistSummary(s.checklist)}</span>}
                <span className="tabular-nums">{formatTime(s.scanned_at)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
