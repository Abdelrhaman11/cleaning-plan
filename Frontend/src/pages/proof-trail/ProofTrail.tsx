import { FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import Button from '@/components/Button';
import Input, { Select } from '@/components/Input';
import PageHeader from '@/components/PageHeader';
import { saveBlob } from '@/helpers/download';
import { getErrorMessage } from '@/helpers/errors';
import { daysAgo, floorLabel, toDateInput } from '@/helpers/format';
import { useFetch } from '@/hooks/useFetch';
import { apiServices } from '@/services/api.service';
import AuditTab from './AuditTab';
import OverdueTab from './OverdueTab';
import ScansTab from './ScansTab';
import type { Filters } from './types';

type Tab = 'scans' | 'overdue' | 'audit';
const TABS: { id: Tab; label: string }[] = [
  { id: 'scans', label: 'Cleanings' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'audit', label: 'Audit log' },
];

export default function ProofTrail() {
  const [tab, setTab] = useState<Tab>('scans');
  const [filters, setFilters] = useState<Filters>({ from: daysAgo(6), to: toDateInput(new Date()), roomId: '', userId: '' });
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);

  const rooms = useFetch(() => apiServices.rooms(), []);
  const staff = useFetch(() => apiServices.users('staff'), []);

  const rangeError = useMemo(() => {
    if (!filters.from || !filters.to) return 'Choose a start and an end date';
    if (filters.from > filters.to) return '"From" must not be after "To"';
    return null;
  }, [filters.from, filters.to]);

  const set = (patch: Partial<Filters>) => setFilters((f) => ({ ...f, ...patch }));

  async function exportProof(format: 'pdf' | 'csv') {
    if (rangeError) return toast.error(rangeError);
    setExporting(format);
    try {
      const { blob, filename } = await apiServices.exportProof({
        from: filters.from,
        to: filters.to,
        room_id: filters.roomId || undefined,
        format,
      });
      saveBlob(blob, filename);
      toast.success(`${format.toUpperCase()} export ready`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not export the report.'));
    } finally {
      setExporting(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Proof Trail"
        description="Evidence of every cleaning: scans, missed cleanings and the tamper-evident audit log."
        actions={
          <>
            <Button variant="secondary" onClick={() => void exportProof('csv')} loading={exporting === 'csv'} disabled={!!exporting || !!rangeError}>
              {exporting !== 'csv' && <FileSpreadsheet className="h-4 w-4" />} CSV
            </Button>
            <Button variant="secondary" onClick={() => void exportProof('pdf')} loading={exporting === 'pdf'} disabled={!!exporting || !!rangeError}>
              {exporting !== 'pdf' && <FileText className="h-4 w-4" />} PDF
            </Button>
          </>
        }
      />

      <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input label="From" type="date" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} />
        <Input label="To" type="date" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
        <Select label="Room" value={filters.roomId} onChange={(e) => set({ roomId: e.target.value })} disabled={tab === 'audit'}>
          <option value="">All rooms</option>
          {(rooms.data ?? []).map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {floorLabel(r.floor)}
            </option>
          ))}
        </Select>
        <Select label="Staff" value={filters.userId} onChange={(e) => set({ userId: e.target.value })}>
          <option value="">All staff</option>
          {(staff.data ?? []).map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </Select>
        {rangeError && (
          <p role="alert" className="text-xs text-red-600 sm:col-span-2 lg:col-span-4">
            {rangeError}
          </p>
        )}
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:col-span-2 lg:col-span-4">
          Exports cover the selected period and room (staff filter applies to the tables). The audit log can be filtered by staff and period.
        </p>
      </div>

      <div role="tablist" aria-label="Proof trail sections" className="mb-4 flex gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={clsx(
              'flex-1 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
              tab === t.id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {rangeError ? null : tab === 'scans' ? <ScansTab filters={filters} /> : tab === 'overdue' ? <OverdueTab filters={filters} /> : <AuditTab filters={filters} />}
    </>
  );
}
