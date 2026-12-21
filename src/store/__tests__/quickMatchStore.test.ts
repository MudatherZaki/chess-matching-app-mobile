export {};

jest.mock('@services/api', () => ({
  apiClient: {
    sendQuickMatch: jest.fn(),
    acceptQuickMatch: jest.fn(),
    declineQuickMatch: jest.fn(async () => ({})),
    cancelQuickMatch: jest.fn(async () => undefined),
    getMyQuickMatches: jest.fn(),
  },
}));

const { apiClient } = require('@services/api');
const { useQuickMatchStore, pruneExpiredQuickMatches } = require('../quickMatchStore');

const person = (username: string) => ({ id: `${username}-id`, username, boardCount: 0 });
const inMinutes = (m: number) => new Date(Date.now() + m * 60_000).toISOString();
const request = (id: string, extra = {}) => ({
  id,
  sender: person('alice'),
  recipient: person('bob'),
  distanceKm: 0.7,
  status: 'pending',
  expiresAt: inMinutes(2),
  createdAt: new Date().toISOString(),
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  useQuickMatchStore.setState({ incoming: [], outgoing: null, lastResolved: null });
});

describe('quick match store', () => {
  it('remembers the request you sent until it is answered', async () => {
    apiClient.sendQuickMatch.mockResolvedValue(request('q1'));

    await useQuickMatchStore.getState().send('bob-id', 1, { latitude: 30, longitude: 31 });
    expect(apiClient.sendQuickMatch).toHaveBeenCalledWith('bob-id', 1, { latitude: 30, longitude: 31 });
    expect(useQuickMatchStore.getState().outgoing.id).toBe('q1');

    useQuickMatchStore.getState().resolved({ requestId: 'q1', status: 'declined' });
    const state = useQuickMatchStore.getState();
    expect(state.outgoing).toBeNull();
    expect(state.lastResolved).toEqual({ requestId: 'q1', status: 'declined', username: 'bob' });
  });

  it('adds incoming requests once and drops them when resolved', () => {
    const store = useQuickMatchStore.getState();
    store.received(request('q1'));
    store.received(request('q1'));
    store.received(request('q2'));
    expect(useQuickMatchStore.getState().incoming.map((r: any) => r.id)).toEqual(['q1', 'q2']);

    useQuickMatchStore.getState().resolved({ requestId: 'q1', status: 'cancelled' });
    expect(useQuickMatchStore.getState().incoming.map((r: any) => r.id)).toEqual(['q2']);
    // Someone else's request ending isn't news for the Radar
    expect(useQuickMatchStore.getState().lastResolved).toBeNull();
  });

  it('accepting returns the new gathering and clears every other request', async () => {
    apiClient.acceptQuickMatch.mockResolvedValue(request('q1', { status: 'accepted', gatheringId: 'g1' }));
    useQuickMatchStore.setState({ incoming: [request('q1'), request('q2')], outgoing: request('q3') });

    const gatheringId = await useQuickMatchStore.getState().accept('q1', 2);

    expect(apiClient.acceptQuickMatch).toHaveBeenCalledWith('q1', 2);
    expect(gatheringId).toBe('g1');
    expect(useQuickMatchStore.getState().incoming).toEqual([]);
    expect(useQuickMatchStore.getState().outgoing).toBeNull();
  });

  it('drops requests whose two minutes ran out', () => {
    useQuickMatchStore.setState({
      incoming: [request('old', { expiresAt: inMinutes(-1) }), request('new')],
      outgoing: request('mine', { expiresAt: inMinutes(-1) }),
    });

    pruneExpiredQuickMatches();

    const state = useQuickMatchStore.getState();
    expect(state.incoming.map((r: any) => r.id)).toEqual(['new']);
    expect(state.outgoing).toBeNull();
    expect(state.lastResolved.status).toBe('expired');
  });

  it('only keeps open requests when loading', async () => {
    apiClient.getMyQuickMatches.mockResolvedValue({
      incoming: [request('q1'), request('q2', { expiresAt: inMinutes(-1) })],
      outgoing: null,
    });

    await useQuickMatchStore.getState().fetch();

    expect(useQuickMatchStore.getState().incoming.map((r: any) => r.id)).toEqual(['q1']);
  });
});
