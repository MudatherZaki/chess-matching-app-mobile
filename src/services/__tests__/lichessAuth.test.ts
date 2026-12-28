import { AppState, Linking } from 'react-native';
import { apiClient } from '../api';
import { signInWithLichess } from '../lichessAuth';

jest.mock('../api', () => ({
  apiClient: { startLichessSignIn: jest.fn(), completeLichessSignIn: jest.fn() },
}));

const networkError = Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' });

describe('signInWithLichess', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
    (apiClient.startLichessSignIn as jest.Mock).mockResolvedValue({ authorizeUrl: 'https://lichess.org/oauth?x', state: 's1' });
    jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    jest.spyOn(Linking, 'addEventListener').mockImplementation((_e, handler: any) => {
      setTimeout(() => handler({ url: 'com.chessmatchingapp://oauth/lichess?code=c1&state=s1' }), 10);
      return { remove: jest.fn() } as any;
    });
  });
  afterEach(() => jest.useRealTimers());

  it('sends the code again when the first try never reached the server', async () => {
    const done = { accessToken: 'a' };
    (apiClient.completeLichessSignIn as jest.Mock)
      .mockRejectedValueOnce(networkError)
      .mockResolvedValueOnce(done);
    const result = signInWithLichess();
    await jest.runAllTimersAsync();
    await expect(result).resolves.toBe(done);
    expect(apiClient.completeLichessSignIn).toHaveBeenCalledTimes(2);
    expect(apiClient.completeLichessSignIn).toHaveBeenLastCalledWith('c1', 's1');
  });

  it('does not resend when the server answered', async () => {
    const rejected = Object.assign(new Error('400'), { isAxiosError: true, response: { status: 400 } });
    (apiClient.completeLichessSignIn as jest.Mock).mockReset().mockRejectedValue(rejected);
    const result = signInWithLichess();
    const assertion = expect(result).rejects.toBe(rejected);
    await jest.runAllTimersAsync();
    await assertion;
    expect(apiClient.completeLichessSignIn).toHaveBeenCalledTimes(1);
  });
});
