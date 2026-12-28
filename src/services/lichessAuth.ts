import { AppState, Linking } from 'react-native';
import { AuthResponse, LichessAuthorizeResponse, LinkedAccount } from '@/types';
import { apiClient } from './api';
import { t } from '@/i18n';

// Must match Lichess:RedirectUri on the backend and the AndroidManifest intent-filter
export const LICHESS_REDIRECT_URI = 'com.chessmatchingapp://oauth/lichess';

// How long to wait after the app comes back to the foreground for the
// deep link to arrive before treating the sign-in as abandoned
const RETURN_GRACE_MS = 2000;

// The user denied access on Lichess, or a newer attempt replaced this one
export class LichessAuthCancelled extends Error {}

let abandonPending: (() => void) | null = null;

/**
 * Links the signed-in user's Lichess account:
 * backend creates the PKCE challenge -> Lichess login in the browser ->
 * deep link back with ?code&state -> backend exchanges the code and stores the account.
 */
export async function connectLichess(): Promise<LinkedAccount> {
  const { code, state } = await authorizeWithLichess(await apiClient.startLichessAuth());
  return sendAfterReturn(() => apiClient.completeLichessAuth(code, state));
}

/**
 * Signs in (or signs up) with Lichess, no BlitzMate password needed:
 * same browser round trip, but the backend answers with our own tokens.
 */
export async function signInWithLichess(): Promise<AuthResponse> {
  const { code, state } = await authorizeWithLichess(await apiClient.startLichessSignIn());
  return sendAfterReturn(() => apiClient.completeLichessSignIn(code, state));
}

// How often to resend the code when the request never reached the server
const HANDBACK_RETRIES = 2;
const HANDBACK_RETRY_DELAY_MS = 1000;
const ACTIVE_WAIT_MS = 3000;

/**
 * Sends the code back to our server once the app is in the foreground again.
 * On iPhone the deep link can arrive while the app is still waking up from
 * the browser, and iOS drops the connections it kept open while the app was
 * in the background, so the first request often fails with no response
 * ("Couldn't reach the server"). Such a request never reached the server,
 * so the single-use code is still unused and it's safe to send it again.
 */
async function sendAfterReturn<T>(send: () => Promise<T>): Promise<T> {
  await waitUntilActive();
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (error: any) {
      const neverArrived = error?.isAxiosError && !error.response && error.code !== 'ECONNABORTED';
      if (!neverArrived || attempt >= HANDBACK_RETRIES) throw error;
      await delay(HANDBACK_RETRY_DELAY_MS);
    }
  }
}

function waitUntilActive(): Promise<void> {
  if (AppState.currentState === 'active') return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(done, ACTIVE_WAIT_MS);
    const sub = AppState.addEventListener('change', status => {
      if (status === 'active') done();
    });
    function done() {
      clearTimeout(timer);
      sub.remove();
      resolve();
    }
  });
}

const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function authorizeWithLichess({ authorizeUrl, state }: LichessAuthorizeResponse) {
  const params = parseQuery(await openAndWaitForRedirect(authorizeUrl));

  if (params.error) {
    throw new LichessAuthCancelled(params.error_description || params.error);
  }
  if (!params.code || params.state !== state) {
    throw new Error(t('auth.lichessFailedRetry'));
  }
  return { code: params.code, state };
}

function openAndWaitForRedirect(authorizeUrl: string): Promise<string> {
  abandonPending?.();

  return new Promise((resolve, reject) => {
    let leftApp = false;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;

    const urlSub = Linking.addEventListener('url', ({ url }) => {
      if (url.startsWith(LICHESS_REDIRECT_URI)) finish(() => resolve(url));
    });

    // The user can close the browser without finishing; there is no redirect then
    const appStateSub = AppState.addEventListener('change', status => {
      if (status !== 'active') {
        leftApp = true;
      } else if (leftApp) {
        clearTimeout(graceTimer);
        // Either the browser was closed early, or Lichess redirected but the
        // deep link didn't reach the app (intent-filter missing from the build)
        graceTimer = setTimeout(
          () =>
            finish(() =>
              reject(new Error(t('auth.lichessUnfinished'))),
            ),
          RETURN_GRACE_MS,
        );
      }
    });

    function finish(settle: () => void) {
      clearTimeout(graceTimer);
      urlSub.remove();
      appStateSub.remove();
      abandonPending = null;
      settle();
    }

    abandonPending = () => finish(() => reject(new LichessAuthCancelled('Superseded')));
    Linking.openURL(authorizeUrl).catch(error => finish(() => reject(error)));
  });
}

function parseQuery(url: string): Record<string, string> {
  const query = url.split('?')[1]?.split('#')[0] ?? '';
  const params: Record<string, string> = {};
  for (const pair of query.split('&')) {
    if (!pair) continue;
    const [key, value = ''] = pair.split('=');
    params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, ' '));
  }
  return params;
}
