jest.mock('@services/api', () => ({
  apiClient: {
    getNearbyTournaments: jest.fn(async () => ({
      tournaments: [{ id: 't1', name: 'Cairo Open', source: 'fide', startsAt: '2027-01-10T00:00:00Z' }],
    })),
    getTournamentPermissions: jest.fn(async () => ({ isAdmin: false, canAddTournaments: true })),
  },
  errorMessage: (_error: any, fallback: string) => fallback,
}));

const { apiClient } = require('@services/api');
const { useTournamentStore, formatTournamentDates } = require('../tournamentStore');

describe('tournamentStore', () => {
  it('asks for the chosen source and radius', async () => {
    useTournamentStore.getState().setFilter('fide');
    useTournamentStore.getState().setRadius(300);
    await useTournamentStore.getState().fetchNearby(30, 31);

    expect(apiClient.getNearbyTournaments).toHaveBeenCalledWith(30, 31, 300, 'fide');
    expect(useTournamentStore.getState().nearby).toHaveLength(1);
  });

  it('sends no source for "all"', async () => {
    useTournamentStore.getState().setFilter('all');
    await useTournamentStore.getState().fetchNearby(30, 31);
    expect(apiClient.getNearbyTournaments).toHaveBeenLastCalledWith(30, 31, 300, undefined);
  });

  it('loads permissions', async () => {
    await useTournamentStore.getState().fetchPermissions();
    expect(useTournamentStore.getState().permissions.canAddTournaments).toBe(true);
  });

  it('removes a deleted tournament locally', () => {
    useTournamentStore.getState().removeLocal('t1');
    expect(useTournamentStore.getState().nearby).toHaveLength(0);
  });
});

describe('formatTournamentDates', () => {
  it('shows one day when it starts and ends the same day', () => {
    const one = formatTournamentDates('2027-01-10T10:00:00Z', '2027-01-10T18:00:00Z');
    expect(one).not.toContain('–');
  });

  it('shows a range for several days', () => {
    expect(formatTournamentDates('2027-01-10T10:00:00Z', '2027-01-12T10:00:00Z')).toContain('–');
  });
});
