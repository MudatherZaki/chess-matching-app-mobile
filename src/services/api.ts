import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  AuthResponse,
  LoginRequest,
  RegisterRequest,
  UpdateProfileRequest,
  SetAvailabilityRequest,
  CreateGatheringRequest,
  CreateReviewRequest,
  Gathering,
  GatheringMessage,
  GatheringMessagesResponse,
  GatheringsResponse,
  UpdateChatReceiptRequest,
  JoinRequest,
  JoinRequestsResponse,
  ReviewListResponse,
  LichessAuthorizeResponse,
  LinkedAccount,
  NearbyUsersResponse,
  QuickMatch,
  QuickMatchesResponse,
  Organizer,
  OrganizersResponse,
  SaveTournamentRequest,
  SetTournamentVenueRequest,
  Tournament,
  TournamentPermissions,
  TournamentSource,
  TournamentsResponse,
} from '@/types';
import { USE_MOCK_DATA, isMockId, mockApi } from '@/mocks';
import { useI18nStore, t } from '@/i18n';

// Staging on Render's free plan. To use a backend on your machine, point this at
// http://localhost:5001 (iOS Simulator) or http://10.0.2.2:5001 (Android emulator).
export const BASE_URL = 'https://blitzmate-api.onrender.com';

const NO_REFRESH_TOKEN = 'No refresh token';

// True when an error means the stored session can't be used any more (no
// refresh token, or the server rejected it), as opposed to a network failure
export const isSessionOver = (error: any): boolean => {
  if (error?.message === NO_REFRESH_TOKEN) return true;
  const status = error?.response?.status;
  return status === 400 || status === 401 || status === 403;
};

// What to tell the user when a request fails: the server's own reason when it
// gave one (the first field error for validation failures), otherwise whether
// the server couldn't be reached at all
export const errorMessage = (error: any, fallback: string): string => {
  const data = error?.response?.data;
  const firstField = data?.details?.[0]?.message;
  if (firstField) return firstField;
  if (data?.message) return data.message;
  if (!error?.response) {
    return error?.code === 'ECONNABORTED'
      ? t('errors.timeout')
      : t('errors.offline');
  }
  return fallback;
};

class ApiClient {
  private instance: AxiosInstance;
  private baseURL: string;
  private onSessionOver?: () => void;

  constructor() {
    this.baseURL = BASE_URL;
    this.instance = axios.create({
      baseURL: this.baseURL,
      // The free server sleeps when idle and can take up to a minute to wake
      timeout: 70000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor to include auth token
    this.instance.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        const token = await AsyncStorage.getItem('accessToken');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        // Lets the server answer in the player's language where it can
        config.headers['Accept-Language'] = useI18nStore.getState().language;
        return config;
      },
      error => Promise.reject(error),
    );

    // Add response interceptor to handle token refresh
    this.instance.interceptors.response.use(
      response => response,
      async error => {
        const originalRequest = error.config;

        // Auth endpoints answer 401 for a wrong password or a dead refresh
        // token; retrying them would replace that message with a refresh error
        // (email verification is the exception: it needs a signed-in player)
        const url: string = originalRequest?.url ?? '';
        const isAuthCall = url.startsWith('/api/v1/auth/') && !url.startsWith('/api/v1/auth/email/');
        if (error.response?.status === 401 && !originalRequest._retry && !isAuthCall) {
          originalRequest._retry = true;

          try {
            const refreshToken = await AsyncStorage.getItem('refreshToken');
            if (!refreshToken) {
              throw new Error(NO_REFRESH_TOKEN);
            }

            const response = await axios.post(
              `${this.baseURL}/api/v1/auth/refresh`,
              { refreshToken },
            );

            const { accessToken, refreshToken: newRefreshToken } = response.data;

            await AsyncStorage.setItem('accessToken', accessToken);
            // The backend doesn't rotate refresh tokens, so the response usually
            // has none; storing undefined would throw and sign the user out
            if (newRefreshToken) {
              await AsyncStorage.setItem('refreshToken', newRefreshToken);
            }

            originalRequest.headers.Authorization = `Bearer ${accessToken}`;
            return this.instance(originalRequest);
          } catch (refreshError: any) {
            // Only a missing or rejected refresh token ends the session; a network
            // blip during the refresh shouldn't sign the user out
            if (isSessionOver(refreshError)) {
              await AsyncStorage.removeItem('accessToken');
              await AsyncStorage.removeItem('refreshToken');
              this.onSessionOver?.();
            }
            throw refreshError;
          }
        }

        return Promise.reject(error);
      },
    );
  }

  // ===== AUTH ENDPOINTS =====

  async register(data: RegisterRequest): Promise<AuthResponse> {
    const response = await this.instance.post('/api/v1/auth/register', data);
    return response.data;
  }

  async login(data: LoginRequest): Promise<AuthResponse> {
    const response = await this.instance.post('/api/v1/auth/login', data);
    return response.data;
  }

  async startLichessSignIn(): Promise<LichessAuthorizeResponse> {
    const response = await this.instance.post('/api/v1/auth/lichess/start', {});
    return response.data;
  }

  async completeLichessSignIn(code: string, state: string): Promise<AuthResponse> {
    const response = await this.instance.post('/api/v1/auth/lichess/callback', { code, state });
    return response.data;
  }

  async verifyEmail(code: string): Promise<{ emailVerified: boolean }> {
    const response = await this.instance.post('/api/v1/auth/email/verify', { code });
    return response.data;
  }

  async resendVerificationEmail(): Promise<void> {
    await this.instance.post('/api/v1/auth/email/resend', {});
  }

  async refresh(refreshToken: string): Promise<AuthResponse> {
    const response = await this.instance.post('/api/v1/auth/refresh', {
      refreshToken,
    });
    return response.data;
  }

  async logout(refreshToken: string): Promise<void> {
    await this.instance.post('/api/v1/auth/logout', { refreshToken });
  }

  // ===== PUSH NOTIFICATIONS =====

  // This phone's Firebase token, so the server can push to it
  async registerDevice(token: string, platform: 'android' | 'ios', language: string): Promise<void> {
    await this.instance.put('/api/v1/devices', { token, platform, language });
  }

  async unregisterDevice(token: string): Promise<void> {
    await this.instance.delete('/api/v1/devices', { params: { token } });
  }

  // ===== PROFILE ENDPOINTS =====

  async getMyProfile() {
    const response = await this.instance.get('/api/v1/profile/me');
    return response.data;
  }

  async getUserProfile(userId: string) {
    if (USE_MOCK_DATA && isMockId(userId)) return mockApi.userProfile(userId);
    const response = await this.instance.get(`/api/v1/profile/${userId}`);
    return response.data;
  }

  async updateProfile(data: UpdateProfileRequest) {
    const response = await this.instance.put('/api/v1/profile/me', data);
    return response.data;
  }

  async uploadPhoto(uri: string, filename: string) {
    const formData = new FormData();
    formData.append('photo', {
      uri,
      type: 'image/jpeg',
      name: filename,
    } as any);

    const response = await this.instance.post(
      '/api/v1/profile/me/photo',
      formData,
      {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      },
    );
    return response.data;
  }

  // ===== INTEGRATION ENDPOINTS =====

  async startLichessAuth(): Promise<LichessAuthorizeResponse> {
    const response = await this.instance.post('/api/v1/integrations/lichess/authorize', {});
    return response.data;
  }

  async completeLichessAuth(code: string, state: string): Promise<LinkedAccount> {
    const response = await this.instance.post('/api/v1/integrations/lichess/callback', {
      code,
      state,
    });
    return response.data;
  }

  async refreshLichess(): Promise<LinkedAccount> {
    const response = await this.instance.post('/api/v1/integrations/lichess/refresh', {});
    return response.data;
  }

  async unlinkLichess(): Promise<void> {
    await this.instance.delete('/api/v1/integrations/lichess');
  }

  async linkChessCom(username: string): Promise<LinkedAccount> {
    const response = await this.instance.put('/api/v1/integrations/chesscom', { username });
    return response.data;
  }

  async refreshChessCom(): Promise<LinkedAccount> {
    const response = await this.instance.post('/api/v1/integrations/chesscom/refresh', {});
    return response.data;
  }

  async unlinkChessCom(): Promise<void> {
    await this.instance.delete('/api/v1/integrations/chesscom');
  }

  // ===== AVAILABILITY ENDPOINTS =====

  async setAvailability(data: SetAvailabilityRequest) {
    const response = await this.instance.post('/api/v1/availability/set', data);
    return response.data;
  }

  // Players with a live beacon near a point: your position when given, else your beacon
  async getNearbyUsers(
    radiusKm: number,
    position?: { latitude: number; longitude: number } | null,
    limit: number = 50,
  ): Promise<NearbyUsersResponse> {
    const request = this.instance.get('/api/v1/availability/nearby', {
      params: {
        radiusKm,
        limit,
        latitude: position?.latitude,
        longitude: position?.longitude,
      },
    });
    if (!USE_MOCK_DATA) return (await request).data;
    return withMocks(request, 'users', mockApi.nearbyUsers(radiusKm), limit);
  }

  // ===== QUICK MATCH ENDPOINTS =====

  async sendQuickMatch(
    recipientId: string,
    boardCount: number,
    position: { latitude: number; longitude: number },
  ): Promise<QuickMatch> {
    const response = await this.instance.post('/api/v1/quick-matches', {
      recipientId,
      boardCount,
      latitude: position.latitude,
      longitude: position.longitude,
    });
    return response.data;
  }

  async getMyQuickMatches(): Promise<QuickMatchesResponse> {
    const response = await this.instance.get('/api/v1/quick-matches/mine');
    return response.data;
  }

  async acceptQuickMatch(id: string, boardCount: number): Promise<QuickMatch> {
    const response = await this.instance.post(`/api/v1/quick-matches/${id}/accept`, { boardCount });
    return response.data;
  }

  async declineQuickMatch(id: string): Promise<QuickMatch> {
    const response = await this.instance.post(`/api/v1/quick-matches/${id}/decline`, {});
    return response.data;
  }

  async cancelQuickMatch(id: string): Promise<void> {
    await this.instance.post(`/api/v1/quick-matches/${id}/cancel`, {});
  }

  // ===== TOURNAMENT ENDPOINTS =====

  async getNearbyTournaments(
    latitude: number,
    longitude: number,
    radiusKm: number,
    source?: TournamentSource,
  ): Promise<TournamentsResponse> {
    const response = await this.instance.get('/api/v1/tournaments/nearby', {
      params: { latitude, longitude, radiusKm, source },
    });
    return response.data;
  }

  async getTournament(tournamentId: string): Promise<Tournament> {
    const response = await this.instance.get(`/api/v1/tournaments/${tournamentId}`);
    return response.data;
  }

  async getTournamentPermissions(): Promise<TournamentPermissions> {
    const response = await this.instance.get('/api/v1/tournaments/permissions');
    return response.data;
  }

  async createTournament(data: SaveTournamentRequest): Promise<Tournament> {
    const response = await this.instance.post('/api/v1/tournaments', data);
    return response.data;
  }

  async updateTournament(tournamentId: string, data: SaveTournamentRequest): Promise<Tournament> {
    const response = await this.instance.put(`/api/v1/tournaments/${tournamentId}`, data);
    return response.data;
  }

  async setTournamentVenue(tournamentId: string, data: SetTournamentVenueRequest): Promise<Tournament> {
    const response = await this.instance.put(`/api/v1/tournaments/${tournamentId}/venue`, data);
    return response.data;
  }

  async deleteTournament(tournamentId: string): Promise<void> {
    await this.instance.delete(`/api/v1/tournaments/${tournamentId}`);
  }

  // Admins only: without a search, everyone who can add tournaments
  async getOrganizers(search?: string): Promise<OrganizersResponse> {
    const response = await this.instance.get('/api/v1/tournaments/organizers', {
      params: { search: search || undefined },
    });
    return response.data;
  }

  async setOrganizer(userId: string, canAddTournaments: boolean): Promise<Organizer> {
    const response = await this.instance.put(`/api/v1/tournaments/organizers/${userId}`, {
      canAddTournaments,
    });
    return response.data;
  }

  // ===== GATHERING ENDPOINTS =====

  async createGathering(data: CreateGatheringRequest): Promise<Gathering> {
    const response = await this.instance.post('/api/v1/gatherings', data);
    return response.data;
  }

  async getNearbyGatherings(
    latitude: number,
    longitude: number,
    radiusKm: number,
    hasBoards: boolean = false,
  ): Promise<GatheringsResponse> {
    const request = this.instance.get('/api/v1/gatherings/nearby', {
      // Only send the filter when it's on, so the server applies it before its limit
      params: { latitude, longitude, radiusKm, hasBoards: hasBoards || undefined },
    });
    if (!USE_MOCK_DATA) return (await request).data;
    return withMocks(request, 'gatherings', mockApi.nearbyGatherings(radiusKm, hasBoards));
  }

  async getMyGatherings(): Promise<GatheringsResponse> {
    const request = this.instance.get('/api/v1/gatherings/mine');
    if (!USE_MOCK_DATA) return (await request).data;
    return withMocks(request, 'gatherings', mockApi.myGatherings());
  }

  async getGathering(gatheringId: string): Promise<Gathering> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.gathering(gatheringId);
    const response = await this.instance.get(`/api/v1/gatherings/${gatheringId}`);
    return response.data;
  }

  async requestToJoin(gatheringId: string, message?: string, boardCount: number = 0): Promise<JoinRequest> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.join(gatheringId, message, boardCount);
    const response = await this.instance.post(`/api/v1/gatherings/${gatheringId}/join`, {
      message,
      boardCount,
    });
    return response.data;
  }

  // Members: change how many boards you're bringing
  async updateMyBoards(gatheringId: string, boardCount: number): Promise<Gathering> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.updateMyBoards(gatheringId, boardCount);
    const response = await this.instance.put(`/api/v1/gatherings/${gatheringId}/boards`, { boardCount });
    return response.data;
  }

  async leaveGathering(gatheringId: string): Promise<void> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.leave(gatheringId);
    await this.instance.post(`/api/v1/gatherings/${gatheringId}/leave`, {});
  }

  // Answer "still playing?": no takes you out of the gathering (or ends it
  // once fewer than two would be left playing)
  async answerStillPlaying(gatheringId: string, stillPlaying: boolean): Promise<void> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return stillPlaying ? undefined : mockApi.leave(gatheringId);
    await this.instance.post(`/api/v1/gatherings/${gatheringId}/still-playing`, { stillPlaying });
  }

  async endGathering(gatheringId: string): Promise<void> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.end(gatheringId);
    await this.instance.post(`/api/v1/gatherings/${gatheringId}/end`, {});
  }

  async cancelGathering(gatheringId: string): Promise<void> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.end(gatheringId);
    await this.instance.post(`/api/v1/gatherings/${gatheringId}/cancel`, {});
  }

  // ===== GATHERING CHAT =====

  // The latest page, or the page before `before` (an earlier message's
  // createdAt, passed back exactly as the server sent it)
  async getGatheringMessages(gatheringId: string, before?: string): Promise<GatheringMessagesResponse> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.messages(gatheringId);
    const response = await this.instance.get(`/api/v1/gatherings/${gatheringId}/messages`, {
      params: { before },
    });
    return response.data;
  }

  async sendGatheringMessage(gatheringId: string, body: string): Promise<GatheringMessage> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return mockApi.sendMessage(gatheringId, body);
    const response = await this.instance.post(`/api/v1/gatherings/${gatheringId}/messages`, { body });
    return response.data;
  }

  async updateChatReceipt(gatheringId: string, receipt: UpdateChatReceiptRequest): Promise<void> {
    if (USE_MOCK_DATA && isMockId(gatheringId)) return;
    await this.instance.post(`/api/v1/gatherings/${gatheringId}/messages/receipt`, receipt);
  }

  // Pending requests to join gatherings you're in
  async getRequestsToApprove(): Promise<JoinRequestsResponse> {
    const request = this.instance.get('/api/v1/gatherings/requests');
    if (!USE_MOCK_DATA) return (await request).data;
    return withMocks(request, 'requests', mockApi.requestsToApprove());
  }

  async getMyRequests(): Promise<JoinRequestsResponse> {
    const request = this.instance.get('/api/v1/gatherings/requests/mine');
    if (!USE_MOCK_DATA) return (await request).data;
    return withMocks(request, 'requests', mockApi.myRequests());
  }

  async approveRequest(requestId: string): Promise<JoinRequest> {
    if (USE_MOCK_DATA && isMockId(requestId)) return mockApi.answer(requestId, 'approved');
    const response = await this.instance.post(`/api/v1/gatherings/requests/${requestId}/approve`, {});
    return response.data;
  }

  async rejectRequest(requestId: string): Promise<JoinRequest> {
    if (USE_MOCK_DATA && isMockId(requestId)) return mockApi.answer(requestId, 'rejected');
    const response = await this.instance.post(`/api/v1/gatherings/requests/${requestId}/reject`, {});
    return response.data;
  }

  async withdrawRequest(requestId: string): Promise<void> {
    if (USE_MOCK_DATA && isMockId(requestId)) return mockApi.withdraw(requestId);
    await this.instance.post(`/api/v1/gatherings/requests/${requestId}/withdraw`, {});
  }

  // ===== REVIEW ENDPOINTS =====

  async createReview(data: CreateReviewRequest) {
    if (USE_MOCK_DATA && isMockId(data.gatheringId)) return { id: `mock-review-${Date.now()}` };
    const response = await this.instance.post('/api/v1/reviews', data);
    return response.data;
  }

  async getReviewsForUser(userId: string): Promise<ReviewListResponse> {
    if (USE_MOCK_DATA && isMockId(userId)) return mockApi.reviewsFor(userId);
    const response = await this.instance.get(`/api/v1/reviews/user/${userId}`);
    return response.data;
  }

  // ===== BLOCK ENDPOINTS =====

  async blockUser(userId: string, reason?: string) {
    const response = await this.instance.post('/api/v1/blocks', {
      userId,
      reason,
    });
    return response.data;
  }

  async unblockUser(userId: string) {
    const response = await this.instance.delete(`/api/v1/blocks/${userId}`);
    return response.data;
  }

  async getBlockList() {
    const response = await this.instance.get('/api/v1/blocks');
    return response.data;
  }

  // ===== UTILITY =====

  setAuthToken(token: string) {
    this.instance.defaults.headers.common.Authorization = `Bearer ${token}`;
  }

  clearAuthToken() {
    delete this.instance.defaults.headers.common.Authorization;
  }

  // Called when a refresh is rejected, so the app can return to sign-in
  setOnSessionOver(handler: () => void) {
    this.onSessionOver = handler;
  }
}

// Appends mock items to a list response; if the real request fails (e.g. backend
// offline), the mocks are still returned so the UI can be exercised.
async function withMocks<T>(
  request: Promise<{ data: any }>,
  key: string,
  mocks: T[],
  limit?: number,
) {
  let data: any = {};
  try {
    data = (await request).data ?? {};
  } catch (error) {
    console.warn(`[mock] real request failed, showing mock ${key} only`, error);
  }
  let items = [...(data[key] ?? []), ...mocks];
  if (limit !== undefined) items = items.slice(0, limit);
  return { ...data, [key]: items, count: items.length };
}

export const apiClient = new ApiClient();
