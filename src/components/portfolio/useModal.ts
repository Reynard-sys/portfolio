import { useCallback, useLayoutEffect, useRef } from "react";

/**
 * Native modal dialog that opens on mount, holds the page still behind it and
 * plays its closing animation (`[data-closing]` in CSS) before it goes.
 */
export function useModal(onClosed: () => void) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const done = useRef(onClosed);
  done.current = onClosed;
  const closing = useRef(false);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      root.style.overflow = overflow;
      dialog.close();
    };
  }, []);

  const close = useCallback(() => {
    const dialog = dialogRef.current;
    if (closing.current) return;
    closing.current = true;
    if (!dialog) return done.current();
    dialog.dataset.closing = "";
    const running = dialog.getAnimations().map((a) => a.finished);
    void Promise.allSettled(running).then(() => done.current());
  }, []);

  return {
    dialogRef,
    close,
    dialogProps: {
      onCancel: (e: React.SyntheticEvent) => {
        e.preventDefault();
        close();
      },
      onClose: (e: React.SyntheticEvent<HTMLDialogElement>) => {
        // Some browsers close it whatever onCancel says, e.g. on Android back
        if (!e.currentTarget.open) done.current();
      },
      onClick: (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) close();
      },
    },
  };
}
