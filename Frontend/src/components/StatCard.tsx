import clsx from 'clsx';
import type { LucideIcon } from 'lucide-react';

interface Props {
  title: string;
  value: number | string;
  caption?: string;
  icon: LucideIcon;
  tone?: 'brand' | 'red' | 'amber' | 'sky';
}

const tones = {
  brand: 'bg-brand-50 text-brand-600 dark:bg-brand-950/50 dark:text-brand-400',
  red: 'bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400',
  sky: 'bg-sky-50 text-sky-600 dark:bg-sky-950/40 dark:text-sky-400',
};

export default function StatCard({ title, value, caption, icon: Icon, tone = 'brand' }: Props) {
  return (
    <div className="card flex items-start justify-between p-5">
      <div>
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">{title}</p>
        <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">{value}</p>
        {caption && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{caption}</p>}
      </div>
      <div className={clsx('rounded-xl p-2.5', tones[tone])}>
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}
