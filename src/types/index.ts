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
  latitude: number;
  longitude: number;
  expiresInHours?: number;
  expiresInMinutes?: number;
}

export interface SetAvailabilityResponse {
  isAvailable: boolean;
  expiresAt: string;
  location: Location;
}

// Nearby Users
export interface NearbyUser extends UserPublicProfile {
  distanceKm: number;
  availableUntil?: string;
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
  // Members only: when the latest chat message was sent
  lastMessageAt?: string;
  // Members only: when the latest chat message you've seen was sent
  myChatReadUpTo?: string;
  // Its planned end passed with people still playing, so it stayed open;
  // endsAt is then just the next "still playing?" check
  keptOpen?: boolean;
  // You've been asked "still playing?" and haven't answered yet
  askedIfStillPlaying?: boolean;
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

// Gathering chat: members only, and only while the gathering is active
export interface GatheringMessage {
  id: string;
  gatheringId: string;
  sender: GatheringPerson;
  body: string;
  createdAt: string;
}

export interface GatheringMessagesResponse {
  // Oldest first
  messages: GatheringMessage[];
  count: number;
  // Whether there are older messages before this page
  hasMore: boolean;
  canSend: boolean;
  // How far each member has received and read
  receipts: ChatReceipt[];
}

// A member's receipts are the createdAt of the newest message that reached
// one of their devices, and of the newest one they've seen
export interface ChatReceipt {
  member: GatheringPerson;
  deliveredUpTo?: string;
  readUpTo?: string;
}

export interface UpdateChatReceiptRequest {
  deliveredUpTo?: string;
  readUpTo?: string;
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

export interface StillPlayingCheckPayload {
  gatheringId: string;
  venueName: string;
  askedAt: string;
}

export interface GatheringUpdatedPayload {
  gatheringId: string;
  status: GatheringStatus;
  memberCount: number;
  boardCount: number;
  shortOnBoards: boolean;
}

export interface GatheringChatReceiptPayload {
  gatheringId: string;
  userId: string;
  deliveredUpTo?: string;
  readUpTo?: string;
}

export interface GatheringMessageReceivedPayload {
  message: GatheringMessage;
}

export interface UserAvailabilityChangedPayload {
  userId: string;
  isAvailable: boolean;
}

// Quick match: ask a player whose beacon is live to play now. Accepting starts
// a gathering where their beacon is, with both of you in it.
export type QuickMatchStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'cancelled';

export interface QuickMatch {
  id: string;
  sender: GatheringPerson;
  recipient: GatheringPerson;
  distanceKm: number;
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

// Two tabs: Play (ready players, gatherings, quick match) and Tournaments.
// Profile and Settings open from the header picture in either tab.
export type AppTabParamList = {
  PlayStack: NavigatorScreenParams<PlayStackParamList> | undefined;
  TournamentsStack: NavigatorScreenParams<TournamentsStackParamList> | undefined;
};

// The sections at the top of the Play tab
export type PlaySection = 'nearby' | 'mine' | 'requests';

// Your own profile and the settings, pushed onto whichever tab you're in
export type AccountScreensParamList = {
  Profile: undefined;
  EditProfile: undefined;
  Settings: undefined;
  BlockList: undefined;
  About: undefined;
};

export type PlayStackParamList = AccountScreensParamList & {
  // section: open on this section (e.g. Nearby after turning the beacon on)
  Play: { section?: PlaySection } | undefined;
  // player: set when opened from the Radar list, so you can quick match from the profile
  UserProfile: { userId: string; player?: NearbyUser };
  SetAvailability: undefined;
  GatheringDetail: { gatheringId: string };
  CreateGathering: undefined;
  ReviewGathering: { gatheringId: string };
  GatheringChat: { gatheringId: string; title?: string };
};

export type TournamentsStackParamList = AccountScreensParamList & {
  Tournaments: undefined;
  TournamentDetail: { tournamentId: string };
  // tournamentId: editing an existing one; otherwise adding a new one
  EditTournament: { tournamentId?: string } | undefined;
  // Pin the real venue of a FIDE tournament (FIDE only gives the city)
  SetTournamentVenue: { tournamentId: string };
  Organizers: undefined;
};

// Older names the screens still use
export type HomeStackParamList = PlayStackParamList;
export type GatheringsStackParamList = PlayStackParamList;
export type ProfileStackParamList = AccountScreensParamList;
export type SettingsStackParamList = AccountScreensParamList;

// ===== Tournaments =====
// FIDE-rated ones are imported daily from FIDE; friendly ones are added by
// people an admin allowed to. Only a list of events: no results or scores.
export type TournamentSource = 'fide' | 'friendly';

export interface Tournament {
  id: string;
  source: TournamentSource;
  name: string;
  city?: string | null;
  countryName?: string | null;
  venueName?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  // FIDE gives only the city, so the pin is the city centre
  locationIsApproximate: boolean;
  distanceKm?: number | null;
  startsAt: string;
  endsAt?: string | null;
  timeControl?: string | null;
  description?: string | null;
  url?: string | null;
  contact?: string | null;
  // The organizer's own website (from FIDE's calendar)
  website?: string | null;
  createdByUsername?: string | null;
  canEdit: boolean;
  canSetVenue: boolean;
}

export interface SetTournamentVenueRequest {
  venueName?: string;
  address?: string;
  latitude: number;
  longitude: number;
}

export interface TournamentsResponse {
  tournaments: Tournament[];
}

export interface TournamentPermissions {
  isAdmin: boolean;
  canAddTournaments: boolean;
}

export interface SaveTournamentRequest {
  name: string;
  venueName?: string;
  address?: string;
  city?: string;
  latitude: number;
  longitude: number;
  startsAt: string;
  endsAt?: string;
  timeControl?: string;
  description?: string;
  url?: string;
  contact?: string;
  // Set when adding a FIDE-rated tournament from its ratings.fide.com page
  fideEventId?: string;
}

export interface Organizer {
  id: string;
  username: string;
  fullName?: string | null;
  email: string;
  photoUrl?: string | null;
  isAdmin: boolean;
  canAddTournaments: boolean;
}

export interface OrganizersResponse {
  users: Organizer[];
}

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
