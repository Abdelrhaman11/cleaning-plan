import { CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Button from '@/components/Button';
import Pagination from '@/components/Pagination';
import { TableSkeleton } from '@/components/Skeleton';
import { EmptyState, ErrorState } from '@/components/States';
import { Badge } from '@/components/StatusBadge';
import { getErrorMessage } from '@/helpers/errors';
import { formatDateTime, shortHash, shortId } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import type { AuditVerification } from '@/types/api';
import type { Filters } from './types';

const PAGE_SIZE = 15;

const ACTION_LABELS: Record<string, string> = {
  'scan.created': 'Scan recorded',
  'scan.photo_attached': 'Photo attached',
};

export default function AuditTab({ filters }: { filters: Filters }) {
  const [page, setPage] = useState(1);
  const [verifying, setVerifying] = useState(false);
  const [result, setResult] = useState<AuditVerification | null>(null);

  useEffect(() => setPage(1), [filters.from, filters.to, filters.userId]);

  const audit = useFetch(
    (signal) => apiServices.audit({ page, limit: PAGE_SIZE, from: filters.from, to: filters.to, actor_id: filters.userId }, signal),
    [page, filters.from, filters.to, filters.userId],
  );

  async function verify() {
    setVerifying(true);
    try {
      const r = await apiServices.verifyAudit();
      setResult(r);
      if (r.valid) toast.success(`Audit chain verified (${r.checked} entries)`);
      else toast.error('Audit chain is BROKEN - see details');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not verify the audit chain.'));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-3">
          {result ? (
            result.valid ? <ShieldCheck className="h-6 w-6 text-emerald-600" /> : <ShieldAlert className="h-6 w-6 text-red-600" />
          ) : (
            <ShieldCheck className="h-6 w-6 text-slate-400" />
          )}
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Tamper-evident hash chain</p>
            {result ? (
              <p className={`text-xs ${result.valid ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'}`} role="status">
                {result.valid
                  ? `Valid · ${result.checked} entries verified · ${formatDateTime(result.verified_at)}`
                  : `Broken at entry #${result.broken_at_id}: ${result.reason ?? 'unknown reason'}`}
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">Re-computes every hash of the append-only log on the server.</p>
            )}
          </div>
        </div>
        <Button onClick={() => void verify()} loading={verifying} variant={result?.valid === false ? 'danger' : 'primary'}>
          {!verifying && <CheckCircle2 className="h-4 w-4" />} Verify chain
        </Button>
      </div>

      <div className="card overflow-hidden">
        {audit.loading ? (
          <TableSkeleton rows={8} cols={5} />
        ) : audit.error ? (
          <ErrorState message={audit.error} onRetry={() => audit.reload()} />
        ) : !audit.data || audit.data.data.length === 0 ? (
          <EmptyState title="No audit entries" message="No audit log entries match the selected staff and period." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-800">
                <thead className="bg-slate-50 dark:bg-slate-900/60">
                  <tr>
                    <th className="th">#</th>
                    <th className="th">Time</th>
                    <th className="th">Action</th>
                    <th className="th">Actor</th>
                    <th className="th">Scan</th>
                    <th className="th">Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {audit.data.data.map((e) => (
                    <tr key={e.id} className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 ${result?.broken_at_id === e.id ? 'bg-red-50 dark:bg-red-950/30' : ''}`}>
                      <td className="td tabular-nums text-slate-500">{e.id}</td>
                      <td className="td whitespace-nowrap tabular-nums">{formatDateTime(e.created_at)}</td>
                      <td className="td">
                        <Badge tone={e.action === 'scan.created' ? 'blue' : 'slate'}>{ACTION_LABELS[e.action] ?? e.action}</Badge>
                      </td>
                      <td className="td">{e.actor?.name ?? '—'}</td>
                      <td className="td font-mono text-xs" title={e.scan_id ?? undefined}>
                        {shortId(e.scan_id)}
                      </td>
                      <td className="td font-mono text-xs text-slate-500" title={`prev: ${e.prev_hash}\nhash: ${e.hash}`}>
                        {shortHash(e.hash)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={audit.data.pagination} onPage={setPage} />
          </>
        )}
      </div>
    </div>
  );
}
