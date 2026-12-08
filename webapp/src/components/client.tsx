"use client";
// Client-side UI kit: forms bound to server actions, dialogs, confirm.
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { LoaderCircle, X, CheckCircle2, AlertCircle } from "lucide-react";
import { btn, cx, type BtnVariant } from "./ui";

/** Every server action used with <ActionForm> returns this shape. */
export type ActionResult = { ok?: boolean; error?: string; message?: string } | null;

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  pendingLabel,
}: {
  children: React.ReactNode;
  variant?: BtnVariant;
  size?: "sm" | "md";
  className?: string;
  pendingLabel?: string;
}) {
  const status = useFormStatus();
  const ctxPending = useContext(ActionPending);
  const pending = status.pending || ctxPending;
  return (
    <button type="submit" disabled={pending} className={cx(btn(variant, size), className)}>
      {pending && <LoaderCircle className="size-4 animate-spin" />}
      {pending && pendingLabel ? pendingLabel : children}
    </button>
  );
}

/**
 * A <form> bound to a server action returning ActionResult. Shows the error inline and
 * a success line, and calls onSuccess (e.g. to close a dialog).
 */
// ActionForm submits through a transition (not the form `action` prop) so React does NOT reset
// the fields after a failed validation: what the user typed stays. Pending state flows via context.
const ActionPending = createContext(false);

export function ActionForm({
  action,
  children,
  className,
  onSuccess,
  resetOnSuccess,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  className?: string;
  onSuccess?: () => void;
  resetOnSuccess?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) {
      if (resetOnSuccess) ref.current?.reset();
      onSuccess?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <form
      ref={ref}
      className={className}
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => formAction(fd));
      }}
    >
      <ActionPending.Provider value={isPending}>
      {children}
      {state?.error && (
        <p role="alert" className="mt-3 flex items-center gap-1.5 text-caption text-flag">
          <AlertCircle className="size-4 shrink-0" /> {state.error}
        </p>
      )}
      {state?.ok && state.message && (
        <p role="status" className="mt-3 flex items-center gap-1.5 text-caption text-gain">
          <CheckCircle2 className="size-4 shrink-0" /> {state.message}
        </p>
      )}
      </ActionPending.Provider>
    </form>
  );
}

/** Native <dialog> modal: focus trap, Esc to close, no dependency. */
export function Dialog({
  trigger,
  title,
  children,
  wide,
}: {
  trigger: (open: () => void) => React.ReactNode;
  title: string;
  children: (close: () => void) => React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  const open = () => {
    setMounted(true);
    requestAnimationFrame(() => ref.current?.showModal());
  };
  const close = () => {
    ref.current?.close();
  };
  return (
    <>
      {trigger(open)}
      <dialog
        ref={ref}
        onClose={() => setMounted(false)}
        onClick={(e) => e.target === ref.current && close()}
        className={cx(
          "m-auto w-[calc(100vw-2rem)] rounded-l border border-line bg-surface p-0 text-ink shadow-float backdrop:bg-ink/40 backdrop:backdrop-blur-[2px] open:animate-[rise_200ms_cubic-bezier(0.16,1,0.3,1)]",
          wide ? "max-w-3xl" : "max-w-lg",
        )}
      >
        {mounted && (
          <div>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-title font-semibold">{title}</h2>
              <button onClick={close} className={btn("ghost", "sm")} aria-label="إغلاق">
                <X className="size-4" />
              </button>
            </div>
            <div className="max-h-[75vh] overflow-y-auto p-5">{children(close)}</div>
          </div>
        )}
      </dialog>
    </>
  );
}

/** A small form that runs an action after a native confirm. For destructive actions. */
export function ConfirmButton({
  action,
  confirm,
  children,
  variant = "danger",
  size = "sm",
  fields,
}: {
  action: (form: FormData) => Promise<void>;
  confirm: string;
  children: React.ReactNode;
  variant?: BtnVariant;
  size?: "sm" | "md";
  fields?: Record<string, string>;
}) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
    >
      {fields && Object.entries(fields).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <SubmitButton variant={variant} size={size}>
        {children}
      </SubmitButton>
    </form>
  );
}
