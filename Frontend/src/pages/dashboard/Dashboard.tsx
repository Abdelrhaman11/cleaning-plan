import { AlertTriangle, CheckCircle2, Clock, RefreshCw, Users } from 'lucide-react';
import { useEffect } from 'react';
import Button from '@/components/Button';
import PageHeader from '@/components/PageHeader';
import { CardSkeleton } from '@/components/Skeleton';
import { ErrorState } from '@/components/States';
import StatCard from '@/components/StatCard';
import { formatCalendarDate, percent } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import LiveFeed from './LiveFeed';

const AUTO_REFRESH_MS = 60_000;

export default function Dashboard() {
  const summary = useFetch(() => apiServices.summary(), []);
  const { reload } = summary;

  // quiet background refresh (overdue state changes with time, not only with scans)
  useEffect(() => {
    const t = setInterval(() => reload(true), AUTO_REFRESH_MS);
    return () => clearInterval(t);
  }, [reload]);

  const s = summary.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={s ? `Today · ${formatCalendarDate(s.date)} (${s.timezone})` : 'Today at a glance'}
        actions={
          <Button variant="secondary" size="sm" onClick={() => reload()}>
            <RefreshCw className="h-4 w-4" /> Refresh
          </Button>
        }
      />

      {summary.loading && !s ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : summary.error && !s ? (
        <div className="card">
          <ErrorState message={summary.error} onRetry={() => reload()} />
        </div>
      ) : s ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Cleanings today"
              value={s.cleanings_today}
              caption={`${s.done} of ${s.scheduled_today} scheduled completed`}
              icon={CheckCircle2}
            />
            <StatCard
              title="Overdue / missed rooms"
              value={s.overdue_rooms}
              caption={s.overdue ? `${s.overdue} overdue cleaning${s.overdue === 1 ? '' : 's'}` : 'Nothing overdue 🎉'}
              icon={AlertTriangle}
              tone={s.overdue > 0 ? 'red' : 'brand'}
            />
            <StatCard
              title="Staff on duty"
              value={s.staff_on_duty}
              caption={`${s.staff_online} signed in right now`}
              icon={Users}
              tone="sky"
            />
            <StatCard title="Still due today" value={s.due} caption="Windows not finished yet" icon={Clock} tone="amber" />
          </div>

          <div className="card mt-4 p-5">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium text-slate-700 dark:text-slate-200">Today&apos;s completion</span>
              <span className="tabular-nums text-slate-500 dark:text-slate-400">{percent(s.done, s.scheduled_today)}%</span>
            </div>
            <div
              className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
              role="progressbar"
              aria-valuenow={percent(s.done, s.scheduled_today)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Completion of today's scheduled cleanings"
            >
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${percent(s.done, s.scheduled_today)}%` }} />
            </div>
          </div>
        </>
      ) : null}

      <div className="mt-6">
        <LiveFeed onNewScan={() => reload(true)} />
      </div>
    </>
  );
}
