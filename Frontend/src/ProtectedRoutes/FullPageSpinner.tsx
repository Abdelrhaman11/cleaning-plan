import Spinner from '@/components/Spinner';

export default function FullPageSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center text-brand-600" role="status" aria-label="Loading">
      <Spinner className="h-8 w-8" />
    </div>
  );
}
