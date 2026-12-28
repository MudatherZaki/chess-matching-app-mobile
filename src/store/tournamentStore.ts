import { create } from 'zustand';
import { apiClient, errorMessage } from '@services/api';
import { Tournament, TournamentPermissions, TournamentSource } from '@/types';
import { localeTag, t } from '@/i18n';

// People travel further for a tournament than for a casual game
export const DEFAULT_TOURNAMENT_RADIUS_KM = 100;

export type TournamentFilter = 'all' | TournamentSource;

interface TournamentState {
  nearby: Tournament[];
  filter: TournamentFilter;
  radiusKm: number;
  permissions: TournamentPermissions;
  isLoading: boolean;
  error: string | null;
  setFilter: (filter: TournamentFilter) => void;
  setRadius: (radiusKm: number) => void;
  fetchNearby: (latitude: number, longitude: number) => Promise<void>;
  fetchPermissions: () => Promise<void>;
  removeLocal: (tournamentId: string) => void;
}

export const useTournamentStore = create<TournamentState>((set, get) => ({
  nearby: [],
  filter: 'all',
  radiusKm: DEFAULT_TOURNAMENT_RADIUS_KM,
  permissions: { isAdmin: false, canAddTournaments: false },
  isLoading: false,
  error: null,

  setFilter: filter => set({ filter }),
  setRadius: radiusKm => set({ radiusKm }),

  fetchNearby: async (latitude, longitude) => {
    const { filter, radiusKm } = get();
    set({ isLoading: true, error: null });
    try {
      const response = await apiClient.getNearbyTournaments(
        latitude,
        longitude,
        radiusKm,
        filter === 'all' ? undefined : filter,
      );
      set({ nearby: response.tournaments, isLoading: false });
    } catch (error) {
      set({ isLoading: false, error: errorMessage(error, t('tournaments.loadFailed')) });
      throw error;
    }
  },

  fetchPermissions: async () => {
    const permissions = await apiClient.getTournamentPermissions();
    set({ permissions });
  },

  removeLocal: tournamentId =>
    set(state => ({ nearby: state.nearby.filter(x => x.id !== tournamentId) })),
}));

// "Sat 10 Jan" or "Sat 10 – Mon 12 Jan" style dates for a tournament
export function formatTournamentDates(startsAt: string, endsAt?: string | null, withTime = false) {
  const start = new Date(startsAt);
  const end = endsAt ? new Date(endsAt) : null;
  const day = (d: Date) =>
    d.toLocaleDateString(localeTag(), { weekday: 'short', day: 'numeric', month: 'short' });
  const time = (d: Date) => d.toLocaleTimeString(localeTag(), { hour: '2-digit', minute: '2-digit' });
  const first = withTime ? `${day(start)} ${time(start)}` : day(start);
  if (!end || end.toDateString() === start.toDateString()) return first;
  return `${first} – ${day(end)}`;
}
