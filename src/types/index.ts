import { NavigatorScreenParams } from '@react-navigation/native';

// User & Authentication
export interface User {
  id: string;
  email: string;
  // false until the 6-digit code from the sign-up email is entered; meeting
  // features (radar, gatherings, reviews) stay locked until then
  emailVerified?: boolean;
  username: string;
  fullName?: string;
  photoUrl?: string;
  bio?: string;
  isAvailable: boolean;
  availabilityExpiresAt?: string;
  // The public place your beacon is at, while it's live
  beaconPlaceName?: string;
  fideId?: string;
  fideRating?: number;
  chessCom?: ChessRating;
  lichess?: ChessRating;
  linkedAccounts?: LinkedAccount[];
  createdAt: string;
  lastLogin?: string;
}

export interface ChessRating {
  username?: string;
  url?: string;
  rating?: number;
}

// External chess account: Lichess (verified via OAuth) or chess.com
// (username only, unverified until chess.com OAuth is available)
export type LinkedPlatform = 'lichess' | 'chesscom';

export interface PlatformRating {
  category: string; // bullet, blitz, rapid, classical, correspondence, daily, ...
  rating: number;
  best?: number; // peak rating (chess.com only)
  games: number;
  provisional: boolean;
  progress?: number;
}

export interface LinkedAccount {
  platform: LinkedPlatform;
  username: string;
  profileUrl: string;
  title?: string;
  verified: boolean;
  ratings: PlatformRating[];
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  memberSince?: string;
  lastSeenAt?: string;
  connectedAt: string;
  lastSyncedAt: string;
}

export interface LichessAuthorizeResponse {
  authorizeUrl: string;
  state: string;
}

export interface UserPublicProfile {
  id: string;
  username: string;
  fullName?: string;
  photoUrl?: string;
  bio?: string;
  fideRating?: number;
  chessComRating?: number;
  lichessRating?: number;
  linkedAccounts?: LinkedAccount[];
}

// Authentication
export interface AuthResponse {
  userId: string;
  email: string;
  username: string;
  emailVerified: boolean;
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  username: string;
  password: string;
  fullName?: string;
}

export interface UpdateProfileRequest {
  fullName?: string;
  bio?: string;
  fideId?: string;
  fideRating?: number;
}

// Location & Availability
export interface Location {
  latitude: number;
  longitude: number;
  address?: string;
}

export interface SetAvailabilityRequest {
  isAvailable: boolean;
  // Your GPS position; the server checks the place is near it
  latitude: number;
  longitude: number;
  expiresInHours?: number;
  // The public place you're at (PublicPlace.ref), required to go live
  placeRef?: string;
}

export interface SetAvailabilityResponse {
  isAvailable: boolean;
  expiresAt: string;
  location: Location;
  place?: PublicPlace;
}

// A named public place (from OpenStreetMap) a beacon can be dropped at, so
// people who quick match always meet somewhere public
export interface PublicPlace {
  ref: string;
  name: string;
  kind: string; // Cafe, Park, Library...
  latitude: number;
  longitude: number;
  distanceMeters: number;
}

export interface PublicPlacesResponse {
  places: PublicPlace[];
  radiusMeters: number;
}

// Nearby Users
export interface NearbyUser extends UserPublicProfile {
  distanceKm: number;
  availableUntil?: string;
  // Kind of public place their beacon is at; the place itself shows once matched
  placeKind?: string;
}

export interface NearbyUsersResponse {
  // Where distances were measured from: your position, else your beacon
  center?: { latitude: number; longitude: number };
  users: NearbyUser[];
  count: number;
}

// Gatherings: someone hosts a meetup at a venue for a time window, people
// nearby ask to join, and one approval from anyone already in it lets them in.
// The app arranges the meetup only; it never tracks games or results.
export type GatheringStatus = 'open' | 'gathered' | 'ended' | 'cancelled';

export interface GatheringPerson {
  id: string;
  username: string;
  fullName?: string;
  photoUrl?: string;
  // Boards they're bringing to this gathering (or would bring, on a join request)
  boardCount: number;
  fideRating?: number;
  chessComRating?: number;
  lichessRating?: number;
}

export interface Gathering {
  id: string;
  host: GatheringPerson;
  status: GatheringStatus;
  startsAt: string;
  endsAt: string;
  note?: string;
  // Only members see the venue and its exact point
  venueName?: string;
  location?: Location;
  approximateLocation: Location;
  distanceKm?: number;
  members: GatheringPerson[];
  memberCount: number;
  // Boards the members are bringing; pending join requests don't count
  boardCount: number;
  // Players outnumber twice the boards, so it could use another board
  shortOnBoards: boolean;
  isMember: boolean;
  isHost: boolean;
  myPendingRequestId?: string;
  // Ended gatherings only: the people you've already reviewed
  reviewedByMe?: string[];
  createdAt: string;
}

export interface GatheringsResponse {
  gatherings: Gathering[];
  count: number;
}

export interface CreateGatheringRequest {
  venueName: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt: string;
  note?: string;
  // Boards the host is bringing
  boardCount: number;
}

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'withdrawn';

export interface JoinRequest {
  id: string;
  gatheringId: string;
  requester: GatheringPerson;
  message?: string;
  status: JoinRequestStatus;
  expiresAt: string;
  createdAt: string;
}

export interface JoinRequestsResponse {
  requests: JoinRequest[];
  count: number;
}

// Reviews: about the person and the meetup, never chess results. No score.
export type ReviewTag = 'friendly' | 'on_time' | 'good_company' | 'patient_with_beginners';

export interface CreateReviewRequest {
  gatheringId: string;
  revieweeId: string;
  tags: ReviewTag[];
  noShow: boolean;
  comment?: string;
}

export interface Review {
  id: string;
  gatheringId: string;
  reviewerId: string;
  reviewerUsername: string;
  reviewerPhotoUrl?: string;
  revieweeId: string;
  tags: ReviewTag[];
  noShow: boolean;
  comment?: string;
  createdAt: string;
}

export interface ReviewListResponse {
  reviews: Review[];
  count: number;
  tagCounts: { tag: ReviewTag; count: number }[];
  noShowCount: number;
}

// Blocking
export interface BlockedUser {
  id: string;
  blockedUsername: string;
  blockedAt: string;
  reason?: string;
}

export interface BlockListResponse {
  blockedUsers: BlockedUser[];
  count: number;
}

// API Errors
export interface ApiError {
  error: string;
  message: string;
  details?: Array<{
    field: string;
    message: string;
  }>;
}

// WebSocket Messages
export interface WebSocketMessage<T> {
  type: string;
  payload: T;
}

export interface JoinRequestReceivedPayload {
  requestId: string;
  gatheringId: string;
  requester: GatheringPerson;
  message?: string;
}

export interface JoinRequestResolvedPayload {
  requestId: string;
  gatheringId: string;
  status: JoinRequestStatus;
}

export interface MemberJoinedPayload {
  gatheringId: string;
  venueName: string;
  member: GatheringPerson;
  memberCount: number;
}

export interface GatheringUpdatedPayload {
  gatheringId: string;
  status: GatheringStatus;
  memberCount: number;
  boardCount: number;
  shortOnBoards: boolean;
}

export interface UserAvailabilityChangedPayload {
  userId: string;
  isAvailable: boolean;
}

// Quick match: ask a player whose beacon is live to play now. Accepting starts
// a gathering at their public place with both of you in it.
export type QuickMatchStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled';

export interface QuickMatch {
  id: string;
  sender: GatheringPerson;
  recipient: GatheringPerson;
  distanceKm: number;
  placeKind?: string;
  status: QuickMatchStatus;
  expiresAt: string;
  createdAt: string;
  gatheringId?: string;
}

export interface QuickMatchesResponse {
  incoming: QuickMatch[];
  outgoing?: QuickMatch | null;
}

export interface QuickMatchResolvedPayload {
  requestId: string;
  status: QuickMatchStatus;
  gatheringId?: string;
}

export interface UserCameOnlinePayload {
  userId: string;
  username: string;
}

// Navigation
export type RootStackParamList = {
  Auth: undefined;
  VerifyEmail: undefined;
  App: NavigatorScreenParams<AppTabParamList> | undefined;
};

export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
};

export type AppTabParamList = {
  HomeStack: undefined;
  GatheringsStack: NavigatorScreenParams<GatheringsStackParamList> | undefined;
  ProfileStack: undefined;
  SettingsStack: undefined;
};

export type HomeStackParamList = {
  Map: undefined;
  // player: set when opened from the Radar list, so you can quick match from the profile
  UserProfile: { userId: string; player?: NearbyUser };
  SetAvailability: undefined;
};

export type GatheringsStackParamList = {
  GatheringsList: undefined;
  GatheringDetail: { gatheringId: string };
  CreateGathering: undefined;
  ReviewGathering: { gatheringId: string };
};

export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
};

export type SettingsStackParamList = {
  Settings: undefined;
  BlockList: undefined;
  About: undefined;
};

// State Management
export interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  isLoading: boolean;
  error: string | null;
  verifyEmailLater: boolean;
  // When the last verification code was emailed (ms), for the resend countdown
  verificationCodeSentAt: number | null;
}

export interface LocationState {
  currentLocation: Location | null;
  isAvailable: boolean;
  isLoading: boolean;
  error: string | null;
}
