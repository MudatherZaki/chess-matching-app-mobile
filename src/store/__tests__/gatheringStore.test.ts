jest.mock('@services/api', () => ({
  apiClient: {
    getNearbyGatherings: jest.fn(async () => ({ gatherings: [], count: 0 })),
    requestToJoin: jest.fn(async (gatheringId: string) => ({ id: 'r1', gatheringId })),
    updateMyBoards: jest.fn(async (gatheringId: string, boardCount: number) => ({
      id: gatheringId,
      boardCount,
    })),
  },
}));

const { apiClient } = require('@services/api');
const { useGatheringStore } = require('../gatheringStore');

const gathering = (id: string, extra = {}) => ({
  id,
  status: 'open',
  memberCount: 1,
  boardCount: 0,
  shortOnBoards: true,
  members: [],
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  useGatheringStore.setState({ nearby: [], mine: [], onlyWithBoards: false, updateVersions: {} });
});

describe('board filter', () => {
  it('asks the server for gatherings with boards only when the filter is on', async () => {
    await useGatheringStore.getState().fetchNearby(30, 31, 10);
    expect(apiClient.getNearbyGatherings).toHaveBeenLastCalledWith(30, 31, 10, false);

    useGatheringStore.getState().setOnlyWithBoards(true);
    await useGatheringStore.getState().fetchNearby(30, 31, 10);
    expect(apiClient.getNearbyGatherings).toHaveBeenLastCalledWith(30, 31, 10, true);
  });
});

describe('boards', () => {
  it('sends the boards a joiner will bring', async () => {
    await useGatheringStore.getState().requestToJoin('g1', 'hi', 2);
    expect(apiClient.requestToJoin).toHaveBeenCalledWith('g1', 'hi', 2);
  });

  it('replaces the gathering after changing my boards', async () => {
    useGatheringStore.setState({ mine: [gathering('g1')] });
    await useGatheringStore.getState().updateMyBoards('g1', 3);
    expect(useGatheringStore.getState().mine[0]).toMatchObject({ id: 'g1', boardCount: 3 });
  });

  it('applies live totals and marks the gathering as updated', () => {
    useGatheringStore.setState({ mine: [gathering('g1')], nearby: [gathering('g2')] });

    useGatheringStore.getState().applyGatheringUpdate({
      gatheringId: 'g1',
      status: 'gathered',
      memberCount: 3,
      boardCount: 1,
      shortOnBoards: true,
    });

    const state = useGatheringStore.getState();
    expect(state.mine[0]).toMatchObject({ status: 'gathered', memberCount: 3, boardCount: 1 });
    expect(state.nearby[0]).toMatchObject({ memberCount: 1, boardCount: 0 });
    expect(state.updateVersions).toEqual({ g1: 1 });
  });
});
