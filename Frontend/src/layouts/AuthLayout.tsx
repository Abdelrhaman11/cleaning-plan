import { ShieldCheck } from 'lucide-react';
import { Outlet } from 'react-router-dom';
import ThemeToggle from '@/components/ThemeToggle';

export default function AuthLayout() {
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-slate-50 to-white px-4 py-10 dark:from-slate-950 dark:via-slate-950 dark:to-brand-950/30">
      <div className="absolute right-4 top-4">
        <ThemeToggle />
      </div>
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lg shadow-brand-600/30">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Cleaning Plan Manager</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Admin console</p>
        </div>
        <Outlet />
      </div>
    </div>
  );
}
