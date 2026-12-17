import clsx from 'clsx';

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue';

const tones: Record<Tone, string> = {
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20 dark:bg-emerald-950/40 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-700 ring-amber-600/20 dark:bg-amber-950/40 dark:text-amber-300',
  red: 'bg-red-50 text-red-700 ring-red-600/20 dark:bg-red-950/40 dark:text-red-300',
  slate: 'bg-slate-100 text-slate-600 ring-slate-500/20 dark:bg-slate-800 dark:text-slate-300',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/20 dark:bg-sky-950/40 dark:text-sky-300',
};

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={clsx('inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone])}>
      {children}
    </span>
  );
}

const statusTone: Record<string, [Tone, string]> = {
  done: ['green', 'Done'],
  due: ['amber', 'Due'],
  overdue: ['red', 'Overdue'],
};

export function StatusBadge({ status }: { status: string }) {
  const [tone, label] = statusTone[status] ?? ['slate', status];
  return <Badge tone={tone}>{label}</Badge>;
}
