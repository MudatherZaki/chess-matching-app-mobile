import { create } from 'zustand';
import { PushData } from '@services/push';

/** A banner shown at the top of the app for something that just happened. */
export interface Notice {
  id: string;
  icon: string;
  title: string;
  body?: string;
  // Shown instead of the icon when the notice is about a person
  person?: { username: string; photoUrl?: string };
  // Where tapping it goes, in the same terms as a push notification
  target: PushData;
}

interface NoticeState {
  current: Notice | null;
  show: (notice: Omit<Notice, 'id'>) => void;
  dismiss: () => void;
}

let nextId = 0;

// One at a time: a newer notice replaces the one on screen
export const useNoticeStore = create<NoticeState>(set => ({
  current: null,
  show: notice => set({ current: { ...notice, id: String(++nextId) } }),
  dismiss: () => set({ current: null }),
}));
