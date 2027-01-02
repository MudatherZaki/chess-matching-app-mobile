import { create } from 'zustand';
import { apiClient } from '@services/api';
import { CreateGatheringRequest, Gathering, GatheringUpdatedPayload, JoinRequest } from '@/types';
import { t } from '@/i18n';

const errorMessage = (error: any, fallback: string) => error?.response?.data?.message || fallback;

interface GatheringState {
  nearby: Gathering[];
  mine: Gathering[];
  // Pending requests to join gatherings you're in (drives the tab badge)
  requestsToApprove: JoinRequest[];
  myRequests: JoinRequest[];
  isLoading: boolean;
  error: string | null;
  // Nearby tab: only gatherings where someone is bringing a board
  onlyWithBoards: boolean;
  // Bumped per gathering on each live update, so an open detail screen reloads
  updateVersions: Record<string, number>;

  setOnlyWithBoards: (on: boolean) => void;
  fetchNearby: (latitude: number, longitude: number, radiusKm: number) => Promise<void>;
  fetchMine: () => Promise<void>;
  fetchRequests: () => Promise<void>;
  createGathering: (data: CreateGatheringRequest) => Promise<Gathering>;
  requestToJoin: (gatheringId: string, message?: string, boardCount?: number) => Promise<JoinRequest>;
  updateMyBoards: (gatheringId: string, boardCount: number) => Promise<Gathering>;
  applyGatheringUpdate: (payload: GatheringUpdatedPayload) => void;
  withdrawRequest: (requestId: string) => Promise<void>;
  approveRequest: (requestId: string) => Promise<JoinRequest>;
  rejectRequest: (requestId: string) => Promise<JoinRequest>;
  leaveGathering: (gatheringId: string) => Promise<void>;
  answerStillPlaying: (gatheringId: string, stillPlaying: boolean) => Promise<void>;
  // Something about a gathering changed that its open screen should reload for
  markChanged: (gatheringId: string) => void;
  endGathering: (gatheringId: string) => Promise<void>;
  cancelGathering: (gatheringId: string) => Promise<void>;
}

export const useGatheringStore = create<GatheringState>((set, get) => ({
  nearby: [],
  mine: [],
  requestsToApprove: [],
  myRequests: [],
  isLoading: false,
  error: null,
  onlyWithBoards: false,
  updateVersions: {},

  setOnlyWithBoards: on => set({ onlyWithBoards: on }),

  fetchNearby: async (latitude, longitude, radiusKm) => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getNearbyGatherings(
        latitude,
        longitude,
        radiusKm,
        get().onlyWithBoards,
      );
      set({ nearby: response.gatherings || [], isLoading: false });
    } catch (error: any) {
      set({ error: errorMessage(error, t('errors.loadGatherings')), isLoading: false });
      throw error;
    }
  },

  fetchMine: async () => {
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getMyGatherings();
      set({ mine: response.gatherings || [], isLoading: false });
    } catch (error: any) {
      set({ error: errorMessage(error, t('errors.loadMyGatherings')), isLoading: false });
      throw error;
    }
  },

  fetchRequests: async () => {
    try {
      const [toApprove, mine] = await Promise.all([
        apiClient.getRequestsToApprove(),
        apiClient.getMyRequests(),
      ]);
      set({ requestsToApprove: toApprove.requests || [], myRequests: mine.requests || [] });
    } catch (error: any) {
      set({ error: errorMessage(error, t('errors.loadJoinRequests')) });
      throw error;
    }
  },

  createGathering: async data => {
    const gathering = await apiClient.createGathering(data);
    set({ mine: [gathering, ...get().mine] });
    return gathering;
  },

  requestToJoin: async (gatheringId, message, boardCount = 0) => {
    const request = await apiClient.requestToJoin(gatheringId, message, boardCount);
    set({
      myRequests: [request, ...get().myRequests],
      nearby: get().nearby.map(g =>
        g.id === gatheringId ? { ...g, myPendingRequestId: request.id } : g,
      ),
    });
    return request;
  },

  updateMyBoards: async (gatheringId, boardCount) => {
    const gathering = await apiClient.updateMyBoards(gatheringId, boardCount);
    set({ mine: get().mine.map(g => (g.id === gatheringId ? gathering : g)) });
    return gathering;
  },

  // Live totals from the server: patch the lists and tell any open detail screen
  applyGatheringUpdate: payload => {
    const patch = (g: Gathering): Gathering =>
      g.id === payload.gatheringId
        ? {
            ...g,
            status: payload.status,
            memberCount: payload.memberCount,
            boardCount: payload.boardCount,
            shortOnBoards: payload.shortOnBoards,
          }
        : g;
    const versions = get().updateVersions;
    set({
      mine: get().mine.map(patch),
      nearby: get().nearby.map(patch),
      updateVersions: {
        ...versions,
        [payload.gatheringId]: (versions[payload.gatheringId] ?? 0) + 1,
      },
    });
  },

  withdrawRequest: async requestId => {
    await apiClient.withdrawRequest(requestId);
    set({
      myRequests: get().myRequests.map(r =>
        r.id === requestId ? { ...r, status: 'withdrawn' } : r,
      ),
      nearby: get().nearby.map(g =>
        g.myPendingRequestId === requestId ? { ...g, myPendingRequestId: undefined } : g,
      ),
    });
  },

  approveRequest: async requestId => {
    const result = await apiClient.approveRequest(requestId);
    set({ requestsToApprove: get().requestsToApprove.filter(r => r.id !== requestId) });
    return result;
  },

  // A "no" only hides the request for you; it's declined once everyone says no
  rejectRequest: async requestId => {
    const result = await apiClient.rejectRequest(requestId);
    set({ requestsToApprove: get().requestsToApprove.filter(r => r.id !== requestId) });
    return result;
  },

  leaveGathering: async gatheringId => {
    await apiClient.leaveGathering(gatheringId);
    set({ mine: get().mine.filter(g => g.id !== gatheringId) });
  },

  answerStillPlaying: async (gatheringId, stillPlaying) => {
    await apiClient.answerStillPlaying(gatheringId, stillPlaying);
    set({
      mine: get().mine.map(g => (g.id === gatheringId ? { ...g, askedIfStillPlaying: false } : g)),
    });
    get().fetchMine().catch(() => {});
  },

  markChanged: gatheringId => {
    const versions = get().updateVersions;
    set({ updateVersions: { ...versions, [gatheringId]: (versions[gatheringId] ?? 0) + 1 } });
  },

  endGathering: async gatheringId => {
    await apiClient.endGathering(gatheringId);
    set({ mine: get().mine.map(g => (g.id === gatheringId ? { ...g, status: 'ended' } : g)) });
  },

  cancelGathering: async gatheringId => {
    await apiClient.cancelGathering(gatheringId);
    set({ mine: get().mine.filter(g => g.id !== gatheringId) });
  },
}));
