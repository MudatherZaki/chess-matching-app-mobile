jest.mock('@services/api', () => ({
  apiClient: {
    getNearbyGatherings: jest.fn(async () => ({ gatherings: [], count: 0 })),
    requestToJoin: jest.fn(async (gatheringId: string) => ({ id: 'r1', gatheringId })),
    updateMyBoards: jest.fn(async (gatheringId: string, boardCount: number) => ({
      id: gatheringId,
      boardCount,
    })),
    answerStillPlaying: jest.fn(async () => undefined),
    getMyGatherings: jest.fn(async () => ({ gatherings: [], count: 0 })),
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

describe('still playing?', () => {
  it('sends the answer and clears the question', async () => {
    useGatheringStore.setState({ mine: [gathering('g1', { askedIfStillPlaying: true })] });
    // Keep the follow-up refresh from replacing the list mid-test
    apiClient.getMyGatherings.mockImplementationOnce(() => new Promise(() => {}));

    await useGatheringStore.getState().answerStillPlaying('g1', true);

    expect(apiClient.answerStillPlaying).toHaveBeenCalledWith('g1', true);
    expect(useGatheringStore.getState().mine[0].askedIfStillPlaying).toBe(false);
  });

  it('marks a gathering as changed so its screen reloads', () => {
    useGatheringStore.getState().markChanged('g1');
    useGatheringStore.getState().markChanged('g1');
    expect(useGatheringStore.getState().updateVersions.g1).toBe(2);
  });
});
