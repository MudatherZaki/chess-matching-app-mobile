import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { apiClient } from '@services/api';
import { getMessaging, startPush, stopPush } from '@services/push';

describe('push notifications', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    jest.restoreAllMocks();
  });

  it('are off on iPhone, which has no push on a free Apple account', async () => {
    Platform.OS = 'ios';
    expect(getMessaging()).toBeNull();

    const register = jest.spyOn(apiClient, 'registerDevice');
    const stop = await startPush('en', jest.fn());
    stop();

    expect(register).not.toHaveBeenCalled();
  });

  it('sign-out tells the server to stop pushing to this phone', async () => {
    await AsyncStorage.setItem('pushToken', 'token-1');
    const unregister = jest.spyOn(apiClient, 'unregisterDevice').mockResolvedValue();

    await stopPush();

    expect(unregister).toHaveBeenCalledWith('token-1');
    expect(await AsyncStorage.getItem('pushToken')).toBeNull();
  });

  it('sign-out without a registered phone sends nothing', async () => {
    const unregister = jest.spyOn(apiClient, 'unregisterDevice').mockResolvedValue();

    await stopPush();

    expect(unregister).not.toHaveBeenCalled();
  });
});
