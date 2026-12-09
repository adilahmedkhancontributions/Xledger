"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

const SheetCtx = createContext<{ close: () => void } | null>(null);
export const useSheet = () => useContext(SheetCtx);

export function Overlay({
  title,
  subtitle,
  onClose,
  children,
  center,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  center?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return createPortal(
    <div className={`fixed inset-0 z-50 flex justify-center ${center ? "items-center p-6" : "items-end sm:items-center sm:p-6"}`}>
      <div className="absolute inset-0 animate-fade-in bg-black/40 backdrop-blur-[6px]" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[92dvh] w-full animate-sheet-up flex-col bg-card/95 shadow-pop backdrop-blur-2xl ${
          center ? "max-w-[340px] rounded-[28px]" : "max-w-[480px] rounded-t-[30px] sm:rounded-[30px]"
        }`}
      >
        {!center && (
          <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight">{title}</h2>
              {subtitle && <p className="mt-0.5 text-[14px] text-sub">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-fill/15 text-sub transition hover:bg-fill/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className={center ? "" : "overflow-y-auto px-6 pb-6 pt-2"}>{children}</div>
      </div>
    </div>,
    document.body
  );
}

export function Sheet({
  trigger,
  triggerClass = "btn btn-primary",
  title,
  subtitle,
  children,
}: {
  trigger: ReactNode;
  triggerClass?: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={triggerClass} onClick={() => setOpen(true)}>
        {trigger}
      </button>
      {open && (
        <Overlay title={title} subtitle={subtitle} onClose={() => setOpen(false)}>
          <SheetCtx.Provider value={{ close: () => setOpen(false) }}>{children}</SheetCtx.Provider>
        </Overlay>
      )}
    </>
  );
}

export function Alert({
  title,
  message,
  confirmLabel,
  destructive,
  pending,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Overlay title={title} onClose={onCancel} center>
      <div className="px-6 pb-4 pt-6 text-center">
        <h3 className="text-[17px] font-semibold">{title}</h3>
        <p className="mt-1.5 text-[14px] leading-snug text-sub">{message}</p>
      </div>
      <div className="grid grid-cols-2 border-t border-line/15 text-[16px]">
        <button type="button" onClick={onCancel} className="rounded-bl-[28px] py-3.5 font-medium text-accent transition hover:bg-fill/10">
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className={`rounded-br-[28px] border-l border-line/15 py-3.5 font-semibold transition hover:bg-fill/10 disabled:opacity-50 ${
            destructive ? "text-bad" : "text-accent"
          }`}
        >
          {pending ? "…" : confirmLabel}
        </button>
      </div>
    </Overlay>
  );
}
