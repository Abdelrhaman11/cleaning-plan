import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';
import clsx from 'clsx';
import { FieldWrap } from './Input';

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: string;
  error?: string;
  wrapperClassName?: string;
}

/** Reusable password field with the show / hide eye button. Use it in every password form. */
const PasswordInput = forwardRef<HTMLInputElement, Props>(function PasswordInput(
  { label, error, wrapperClassName, className, id, ...rest },
  ref,
) {
  const auto = useId();
  const inputId = id ?? auto;
  const [visible, setVisible] = useState(false);

  return (
    <FieldWrap id={inputId} label={label} error={error} className={wrapperClassName}>
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          type={visible ? 'text' : 'password'}
          aria-invalid={!!error}
          className={clsx('field pr-10', error && 'border-red-500', className)}
          {...rest}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </FieldWrap>
  );
});

export default PasswordInput;
