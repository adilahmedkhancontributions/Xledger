"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { Result } from "@/lib/actions";
import { useToast } from "./Toast";
import { Alert, useSheet } from "./Sheet";

const PendingCtx = createContext(false);

/** Runs a server action, shows a toast, closes any surrounding sheet, and refreshes the page. */
export function useAct() {
  const router = useRouter();
  const toast = useToast();
  const sheet = useSheet();
  const [pending, start] = useTransition();

  function act(fn: () => Promise<Result>, after?: (r: Result) => void) {
    start(async () => {
      try {
        const r = await fn();
        if (!r.ok) {
          toast(r.error || "Something went wrong", "error");
          after?.(r);
          return;
        }
        if (r.message) toast(r.message);
        sheet?.close();
        if (r.redirect) router.push(r.redirect);
        // Successful actions revalidate the current route in their response.
        after?.(r);
      } catch (e) {
        toast("Something went wrong. Please try again.", "error");
      }
    });
  }
  return { act, pending };
}

export function ActionForm({
  action,
  children,
  className = "space-y-4",
  resetOnSuccess,
}: {
  action: (fd: FormData) => Promise<Result>;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
}) {
  const { act, pending } = useAct();
  const [error, setError] = useState<string | null>(null);
  return (
    <PendingCtx.Provider value={pending}>
      <form
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          const form = e.currentTarget;
          const fd = new FormData(form);
          setError(null);
          act(
            () => action(fd),
            (r) => {
              if (!r.ok) setError(r.error ?? "Something went wrong");
              else if (resetOnSuccess) form.reset();
            }
          );
        }}
      >
        {children}
        {error && (
          <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-2.5 text-[14px] font-medium text-bad">
            {error}
          </p>
        )}
      </form>
    </PendingCtx.Provider>
  );
}

export function Submit({ children, className = "btn btn-primary btn-lg w-full" }: { children: ReactNode; className?: string }) {
  const pending = useContext(PendingCtx);
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

/** One-tap server action button. */
export function ActionButton({
  action,
  children,
  className = "btn btn-gray btn-sm",
  title,
}: {
  action: () => Promise<Result>;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const { act, pending } = useAct();
  return (
    <button type="button" title={title} className={className} disabled={pending} onClick={() => act(action)}>
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
      {children}
    </button>
  );
}

/** Button that asks for confirmation (iOS-style alert) before running a server action. */
export function ConfirmButton({
  action,
  children,
  className = "btn btn-danger btn-sm",
  title,
  message,
  confirmLabel = "Confirm",
  destructive = true,
}: {
  action: () => Promise<Result>;
  children: ReactNode;
  className?: string;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { act, pending } = useAct();
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <Alert
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          destructive={destructive}
          pending={pending}
          onCancel={() => setOpen(false)}
          onConfirm={() => act(action, () => setOpen(false))}
        />
      )}
    </>
  );
}
