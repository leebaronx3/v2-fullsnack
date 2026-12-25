import type { Person } from '@shared/api';
import {
  type ComponentProps,
  type CSSProperties,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
  useId,
  useRef,
} from 'react';
import { fileUrl } from '../lib/api';
import { parseText } from '../lib/format';

export function Avatar({
  person,
  size = 36,
}: {
  person: Pick<Person, 'username' | 'avatar'>;
  size?: number;
}) {
  const style = { '--size': `${size}px` } as CSSProperties;
  return person.avatar ? (
    <img className="avatar" src={fileUrl(person.avatar)} alt="" style={style} />
  ) : (
    <span className="avatar" style={style} aria-hidden="true">
      {person.username.charAt(0).toUpperCase()}
    </span>
  );
}

interface FieldFrame {
  label: string;
  hint?: string;
  error?: string;
}

function useFieldFrame({ label, hint, error }: FieldFrame) {
  const id = useId();
  const notes = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return {
    control: { id, 'aria-invalid': Boolean(error), 'aria-describedby': notes || undefined },
    frame: (control: ReactNode) => (
      <div className="field">
        <label htmlFor={id}>{label}</label>
        {hint && (
          <p className="hint" id={`${id}-hint`}>
            {hint}
          </p>
        )}
        {control}
        {error && (
          <p className="error" id={`${id}-error`}>
            {error}
          </p>
        )}
      </div>
    ),
  };
}

export function Field({ label, hint, error, ...props }: FieldFrame & ComponentProps<'input'>) {
  const { control, frame } = useFieldFrame({ label, hint, error });
  return frame(<input {...control} {...props} />);
}
export function TextArea({
  label,
  hint,
  error,
  ...props
}: FieldFrame & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { control, frame } = useFieldFrame({ label, hint, error });
  return frame(<textarea dir="auto" {...control} {...props} />);
}
export function Select({
  label,
  hint,
  error,
  children,
  ...props
}: FieldFrame & SelectHTMLAttributes<HTMLSelectElement>) {
  const { control, frame } = useFieldFrame({ label, hint, error });
  return frame(
    <select {...control} {...props}>
      {children}
    </select>,
  );
}

interface ChipProps extends Omit<ComponentProps<'input'>, 'type'> {
  type?: 'checkbox' | 'radio';
  children: ReactNode;
}
export function Chip({ type = 'checkbox', children, ...props }: ChipProps) {
  return (
    <label className="chip">
      <input type={type} {...props} />
      <span>{children}</span>
    </label>
  );
}

export function RichText({ text }: { text: string }) {
  let offset = 0;
  return (
    <div className="rich-text" dir="auto">
      {parseText(text).map(({ type, value }) => {
        const key = offset;
        offset += value.length + 1;
        if (type === 'block')
          return (
            <pre key={key} dir="ltr">
              <code>{value}</code>
            </pre>
          );
        if (type === 'code')
          return (
            <code key={key} dir="ltr">
              {value}
            </code>
          );
        if (type === 'link')
          return (
            <OutLink key={key} href={value}>
              {value}
            </OutLink>
          );
        return <span key={key}>{value}</span>;
      })}
    </div>
  );
}

/** A link that a person typed in. It opens in a new tab and gets no credit from us in search engines. */
export const OutLink = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer nofollow">
    {children}
  </a>
);

export function BuildLinks({ build }: { build: { repoUrl: string | null; demoUrl: string | null } }) {
  if (!build.repoUrl && !build.demoUrl) return null;
  return (
    <span className="links">
      {build.repoUrl && <OutLink href={build.repoUrl}>See the code</OutLink>}
      {build.demoUrl && <OutLink href={build.demoUrl}>Open it live</OutLink>}
    </span>
  );
}

interface ConfirmProps {
  children: ReactNode;
  title: string;
  detail: string;
  confirmLabel: string;
  onConfirm: () => void;
  className?: string;
}
export function ConfirmButton({
  children,
  title,
  detail,
  confirmLabel,
  onConfirm,
  className = 'text-button',
}: ConfirmProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  return (
    <>
      <button type="button" className={className} onClick={() => dialog.current?.showModal()}>
        {children}
      </button>
      <dialog ref={dialog} className="dialog" aria-labelledby={heading}>
        <h2 id={heading}>{title}</h2>
        <p>{detail}</p>
        <div className="actions">
          <button
            type="button"
            className="button button-danger"
            onClick={() => {
              dialog.current?.close();
              onConfirm();
            }}
          >
            {confirmLabel}
          </button>
          <button type="button" className="button button-ghost" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}

export function Progress({ done, total }: { done: number; total: number }) {
  return (
    <div className="progress">
      <progress max={total} value={done} aria-label="Steps done" />
      <p>
        {done} of {total} steps done
      </p>
    </div>
  );
}

/** What a page shows before its data arrives, or when it doesn't. */
export function Pending({ error, onRetry }: { error: Error | null; onRetry?: () => void }) {
  if (!error) {
    return (
      <p className="page loading" role="status">
        Loading…
      </p>
    );
  }
  const final = 'status' in error && error.status === 404;
  return (
    <div className="page empty" role="alert">
      <p>{error.message}</p>
      {onRetry && !final && (
        <button type="button" className="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}
