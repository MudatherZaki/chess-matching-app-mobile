import { create } from 'zustand';
import { apiClient } from '@services/api';
import { Location, QuickMatch, QuickMatchResolvedPayload } from '@/types';

interface QuickMatchState {
  // Requests sent to you that you haven't answered, oldest first
  incoming: QuickMatch[];
  // The one you sent and are waiting on
  outgoing: QuickMatch | null;
  // The last answer to your own request, for the Radar to show
  lastResolved: (QuickMatchResolvedPayload & { username?: string }) | null;

  fetch: () => Promise<void>;
  send: (recipientId: string, boardCount: number, position: Location) => Promise<QuickMatch>;
  // Returns the id of the gathering it started
  accept: (id: string, boardCount: number) => Promise<string | undefined>;
  decline: (id: string) => Promise<void>;
  cancel: () => Promise<void>;
  received: (request: QuickMatch) => void;
  resolved: (payload: QuickMatchResolvedPayload) => void;
  clearLastResolved: () => void;
}

const stillOpen = (request: QuickMatch) =>
  request.status === 'pending' && new Date(request.expiresAt).getTime() > Date.now();

export const useQuickMatchStore = create<QuickMatchState>((set, get) => ({
  incoming: [],
  outgoing: null,
  lastResolved: null,

  fetch: async () => {
    const mine = await apiClient.getMyQuickMatches();
    set({ incoming: mine.incoming.filter(stillOpen), outgoing: mine.outgoing ?? null });
  },

  send: async (recipientId, boardCount, position) => {
    const request = await apiClient.sendQuickMatch(recipientId, boardCount, position);
    set({ outgoing: request, lastResolved: null });
    return request;
  },

  accept: async (id, boardCount) => {
    const result = await apiClient.acceptQuickMatch(id, boardCount);
    // Accepting cancels your other requests, both ways
    set({ incoming: [], outgoing: null });
    return result.gatheringId;
  },

  decline: async id => {
    set({ incoming: get().incoming.filter(r => r.id !== id) });
    await apiClient.declineQuickMatch(id);
  },

  cancel: async () => {
    const outgoing = get().outgoing;
    if (!outgoing) return;
    set({ outgoing: null });
    await apiClient.cancelQuickMatch(outgoing.id);
  },

  received: request => {
    if (get().incoming.some(r => r.id === request.id)) return;
    set({ incoming: [...get().incoming, request] });
  },

  resolved: payload => {
    const { incoming, outgoing } = get();
    const mine = outgoing?.id === payload.requestId ? outgoing : null;
    set({
      incoming: incoming.filter(r => r.id !== payload.requestId),
      outgoing: mine ? null : outgoing,
      lastResolved: mine ? { ...payload, username: mine.recipient.username } : get().lastResolved,
    });
  },

  clearLastResolved: () => set({ lastResolved: null }),
}));

// Drops requests whose two minutes ran out, in case the server's notice was missed
export const pruneExpiredQuickMatches = () => {
  const { incoming, outgoing } = useQuickMatchStore.getState();
  const openIncoming = incoming.filter(stillOpen);
  const outgoingOpen = outgoing && stillOpen(outgoing) ? outgoing : null;
  if (openIncoming.length !== incoming.length || outgoingOpen !== outgoing) {
    useQuickMatchStore.setState({
      incoming: openIncoming,
      outgoing: outgoingOpen,
      lastResolved:
        outgoing && !outgoingOpen
          ? { requestId: outgoing.id, status: 'expired', username: outgoing.recipient.username }
          : useQuickMatchStore.getState().lastResolved,
    });
  }
};
