"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";

export function Modal({ title, children, onDismiss, busy = false }: {
  title: string; children: ReactNode; onDismiss(): void; busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onCancel={event => { event.preventDefault(); if (!busy) onDismiss(); }}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border bg-card p-5 text-foreground shadow-xl backdrop:bg-midnight/55 sm:p-7"
    >
      <h2 id={titleId} className="mb-4 text-xl font-semibold tracking-tight">{title}</h2>
      {children}
    </dialog>
  );
}
