import { create } from 'zustand';

// A single in-flight toast. The screen that fires it owns the side effects
// (e.g. committing an unwatch); the toast just narrates and offers an
// optional action button. Replacing one toast with another silently drops
// the previous one — callers that need a "commit on dismiss" guarantee
// must run their own timer alongside the toast (see `softUnwatch`).

export type Toast = {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  // ms the toast stays visible. Defaults to 4000.
  durationMs?: number;
};

type ToastState = {
  toast: Toast | null;
  showToast: (t: Omit<Toast, 'id'>) => number;
  dismissToast: (id?: number) => void;
};

let nextId = 1;

export const useToast = create<ToastState>((set, get) => ({
  toast: null,

  showToast: (t) => {
    const id = nextId++;
    set({ toast: { id, ...t } });
    return id;
  },

  dismissToast: (id) => {
    const cur = get().toast;
    if (!cur) return;
    if (id != null && cur.id !== id) return;
    set({ toast: null });
  },
}));
