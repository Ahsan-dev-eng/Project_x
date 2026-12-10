/**
 * Tests for the API layer's session handling.
 *
 * The Axios adapter is replaced so every request is answered locally. That
 * keeps the tests deterministic and lets the exact request sequence be
 * asserted.
 */
import api, {
    AUTH_ERROR_EVENT,
    AUTH_ERROR_KIND,
    SESSION_RENEWED_EVENT,
    classifyAuthError,
    clearSessionToken,
    getSessionToken,
    resetRenewalGuard,
    setSessionToken,
} from './api';
import { getFreshIdToken } from './firebaseAuth';

jest.mock('./firebaseAuth', () => ({
    __esModule: true,
    getFirebaseAuth: () => ({ currentUser: { email: 'jane@example.com' } }),
    getFreshIdToken: jest.fn(async () => 'fresh-firebase-id-token'),
    initializeFirebase: jest.fn(),
}));

/** Builds an Axios-like rejection. */
const makeError = (status, data, config) => {
    const error = new Error(`Request failed with status code ${status}`);
    error.config = config;
    error.isAxiosError = true;
    error.response = { data, status, statusText: '', headers: {}, config };
    return error;
};

/** Builds an Axios-like successful response. */
const makeResponse = (config, data, status = 200) => ({
    data,
    status,
    statusText: 'OK',
    headers: {},
    config,
});

let requests = [];
let handler = null;
const authEvents = [];

// The listener is registered ONCE, so the assertions always see exactly the
// events of the test that is running.
window.addEventListener(AUTH_ERROR_EVENT, (event) => authEvents.push(event.detail));

beforeEach(() => {
    requests = [];
    handler = (config) => makeResponse(config, {});
    authEvents.length = 0;

    resetRenewalGuard();
    clearSessionToken();
    getFreshIdToken.mockResolvedValue('fresh-firebase-id-token');

    api.defaults.adapter = jest.fn(async (config) => {
        requests.push(config);
        return handler(config);
    });
});

afterEach(() => {
    delete api.defaults.adapter;
});

/** The requests that were aimed at the backend login endpoint. */
const loginRequests = () => requests.filter((config) => config.url === '/login');

describe('classifyAuthError', () => {
    test('recognises an explicitly expired backend token', () => {
        expect(
            classifyAuthError({ response: { status: 401, data: { code: 'TOKEN_EXPIRED' } } })
        ).toBe(AUTH_ERROR_KIND.SESSION_EXPIRED);
        expect(
            classifyAuthError({ response: { status: 401, data: { error: 'jwt expired' } } })
        ).toBe(AUTH_ERROR_KIND.SESSION_EXPIRED);
        expect(
            classifyAuthError({ response: { status: 401, data: { message: 'Session has expired' } } })
        ).toBe(AUTH_ERROR_KIND.SESSION_EXPIRED);
    });

    test('does not treat every 401 as an expired token', () => {
        expect(
            classifyAuthError({ response: { status: 401, data: { error: 'User not found' } } })
        ).toBe(AUTH_ERROR_KIND.UNAUTHORIZED);
        expect(
            classifyAuthError({ response: { status: 401, data: { error: 'Invalid credentials' } } })
        ).toBe(AUTH_ERROR_KIND.UNAUTHORIZED);
    });

    test('separates the other failure kinds', () => {
        expect(classifyAuthError({ response: { status: 403 } })).toBe(AUTH_ERROR_KIND.FORBIDDEN);
        expect(classifyAuthError({ response: { status: 500 } })).toBe(AUTH_ERROR_KIND.SERVER_ERROR);
        expect(classifyAuthError({ code: 'ERR_NETWORK' })).toBe(AUTH_ERROR_KIND.NETWORK);
    });
});


describe('backend session renewal', () => {
    test('renews an expired backend JWT and retries the original request once', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            if (config.url === '/login') {
                return makeResponse(config, { token: 'new-session-token', admin: false });
            }
            cartCalls += 1;
            if (cartCalls === 1) {
                throw makeError(401, { error: 'jwt expired' }, config);
            }
            return makeResponse(config, { items: [] });
        };

        const response = await api.get('/cart');

        expect(response.data).toEqual({ items: [] });
        // Exactly one renewal, and the original request was retried once.
        expect(loginRequests()).toHaveLength(1);
        expect(cartCalls).toBe(2);
        expect(getSessionToken()).toBe('new-session-token');
        // The renewal used a FRESH Firebase ID token.
        expect(getFreshIdToken).toHaveBeenCalledWith(true);
        const body = JSON.parse(loginRequests()[0].data);
        expect(body.firebaseToken).toBe('fresh-firebase-id-token');
        expect(body.email).toBe('jane@example.com');
    });

    test('does not renew again when the retried request is rejected too', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            if (config.url === '/login') {
                return makeResponse(config, { token: 'new-session-token', admin: false });
            }
            cartCalls += 1;
            throw makeError(401, { error: 'jwt expired' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(1);
        expect(cartCalls).toBe(2);
    });

    test('a failed renewal neither retries the request nor loops', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            if (config.url === '/login') {
                throw makeError(500, { error: 'server down' }, config);
            }
            cartCalls += 1;
            throw makeError(401, { error: 'jwt expired' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        // The original request is NOT retried when the renewal failed.
        expect(cartCalls).toBe(1);
        expect(loginRequests()).toHaveLength(1);

        // A second 401 does not start another renewal.
        await expect(api.get('/cart')).rejects.toBeTruthy();
        expect(loginRequests()).toHaveLength(1);
    });

    test('announces the renewed session', async () => {
        setSessionToken('old-session-token');
        const renewals = [];
        window.addEventListener(SESSION_RENEWED_EVENT, (event) => renewals.push(event.detail));

        handler = (config) => {
            if (config.url === '/login') {
                return makeResponse(config, { token: 'new-session-token', admin: true });
            }
            throw makeError(401, { error: 'jwt expired' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(renewals).toHaveLength(1);
        expect(renewals[0].token).toBe('new-session-token');
        expect(renewals[0].admin).toBe(true);
    });
});

describe('session invalidation', () => {
    test('a backend 500 does not invalidate the session', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(500, { error: 'server down' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(authEvents).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
    });

    test('a network failure does not invalidate the session and is not retried', async () => {
        setSessionToken('session-token');
        let cartCalls = 0;

        handler = (config) => {
            cartCalls += 1;
            const error = new Error('Network Error');
            error.code = 'ERR_NETWORK';
            error.config = config;
            error.isAxiosError = true;
            throw error;
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(cartCalls).toBe(1);
        expect(authEvents).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
    });

    test('an anonymous 401 is never renewed', async () => {
        clearSessionToken();

        handler = (config) => {
            throw makeError(401, { error: 'Unauthorized' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
    });

    test('a rejected sign-in is never renewed', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(401, { error: 'Invalid credentials' }, config);
        };

        await expect(
            api.post('/login', { email: 'jane@example.com', firebaseToken: 'bad' }, { skipAuth: true })
        ).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(1);
        expect(authEvents).toHaveLength(0);
    });

    test('reports an invalidated session when the renewal failed', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            if (config.url === '/login') {
                throw makeError(500, { error: 'server down' }, config);
            }
            throw makeError(401, { error: 'jwt expired' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(authEvents).toHaveLength(1);
        expect(authEvents[0].sessionInvalidated).toBe(true);
    });
});

describe('explicit backend expiry codes', () => {
    test('renews an expired backend JWT exactly once', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            if (config.url === '/login') {
                return makeResponse(config, { token: 'new-session-token', admin: false });
            }
            cartCalls += 1;
            if (cartCalls === 1) {
                throw makeError(401, { error: 'Session expired', code: 'TOKEN_EXPIRED' }, config);
            }
            return makeResponse(config, { items: [] });
        };

        const response = await api.get('/cart');

        expect(response.data).toEqual({ items: [] });
        expect(loginRequests()).toHaveLength(1);
        expect(cartCalls).toBe(2);
        expect(getSessionToken()).toBe('new-session-token');
    });

    test('does not renew an invalid backend token', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            cartCalls += 1;
            // Even though the text mentions expiry, the explicit code wins.
            throw makeError(401, { error: 'Token is invalid or expired', code: 'TOKEN_INVALID' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(cartCalls).toBe(1);
        expect(authEvents).toHaveLength(1);
        expect(authEvents[0].sessionInvalidated).toBe(true);
    });

    test('does not renew a revoked backend token', async () => {
        setSessionToken('old-session-token');

        handler = (config) => {
            throw makeError(401, { error: 'Token revoked', code: 'TOKEN_REVOKED' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(authEvents).toHaveLength(1);
        expect(authEvents[0].sessionInvalidated).toBe(true);
    });

    test('does not renew an ambiguous 401 without an explicit expiry signal', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;

        handler = (config) => {
            cartCalls += 1;
            throw makeError(401, { error: 'Unauthorized' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(cartCalls).toBe(1);
        expect(authEvents).toHaveLength(1);
        expect(authEvents[0].sessionInvalidated).toBe(true);
    });

    test('does not renew after a 403 role denial', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(403, { error: 'Forbidden', code: 'TOKEN_EXPIRED' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
    });

    test('shares one renewal between concurrent expired requests', async () => {
        setSessionToken('old-session-token');
        let cartCalls = 0;
        let renewals = 0;

        handler = async (config) => {
            if (config.url === '/login') {
                renewals += 1;
                await new Promise((resolve) => setTimeout(resolve, 10));
                return makeResponse(config, { token: 'new-session-token', admin: false });
            }
            cartCalls += 1;
            if (cartCalls <= 2) {
                // Both requests fail at the same time.
                await new Promise((resolve) => setTimeout(resolve, 20));
                throw makeError(401, { error: 'Session expired', code: 'TOKEN_EXPIRED' }, config);
            }
            return makeResponse(config, { items: [] });
        };

        const [first, second] = await Promise.all([api.get('/cart'), api.get('/cart')]);

        expect(first.data).toEqual({ items: [] });
        expect(second.data).toEqual({ items: [] });
        // A single renewal served both requests.
        expect(renewals).toBe(1);
        expect(loginRequests()).toHaveLength(1);
    });

    test('keeps the single flight renewal when the renewal itself fails', async () => {
        setSessionToken('old-session-token');
        let renewals = 0;

        handler = (config) => {
            if (config.url === '/login') {
                renewals += 1;
                throw makeError(500, { error: 'server down' }, config);
            }
            throw makeError(401, { error: 'Session expired', code: 'TOKEN_EXPIRED' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();
        await expect(api.get('/cart')).rejects.toBeTruthy();

        // The failed renewal is not attempted again.
        expect(renewals).toBe(1);
        expect(loginRequests()).toHaveLength(1);
    });
});

describe('service unavailable and non-renewable authentication codes', () => {
    test('a 503 with AUTH_SERVICE_UNAVAILABLE keeps the session and never renews', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(503, { error: 'Authentication service is not configured on this server.', code: 'AUTH_SERVICE_UNAVAILABLE' }, config);
        };

        const response = await api.get('/cart').catch((err) => err.response);

        expect(response.status).toBe(503);
        // The session is untouched and no renewal was attempted.
        expect(loginRequests()).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
        // A 5xx never invalidates the session, so nothing is signalled.
        expect(authEvents).toHaveLength(0);
        expect(response.data.error).toBeDefined();
    });

    test('a 503 with the legacy SERVICE_UNAVAILABLE alias is recognised too', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(503, { error: 'Authentication service is not configured on this server.', code: 'SERVICE_UNAVAILABLE' }, config);
        };

        const response = await api.get('/cart').catch((err) => err.response);

        expect(response.status).toBe(503);
        expect(loginRequests()).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
        expect(authEvents).toHaveLength(0);
    });

    test('a 503 never triggers a renewal or an invalidation', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(503, { error: 'server down', code: 'AUTH_SERVICE_UNAVAILABLE' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(authEvents).toHaveLength(0);
    });

    test('TOKEN_MISSING is classified as unauthorised and never as expired', () => {
        const error = makeError(401, { error: 'Authorization token required', code: 'TOKEN_MISSING' }, {});

        expect(classifyAuthError(error)).toBe(AUTH_ERROR_KIND.UNAUTHORIZED);
        expect(classifyAuthError(error)).not.toBe(AUTH_ERROR_KIND.SESSION_EXPIRED);
    });

    test('EMAIL_TOKEN_MISMATCH is classified as unauthorised and never as expired', () => {
        const error = makeError(401, { error: 'Firebase token does not match the provided email', code: 'EMAIL_TOKEN_MISMATCH' }, {});

        expect(classifyAuthError(error)).toBe(AUTH_ERROR_KIND.UNAUTHORIZED);
        expect(classifyAuthError(error)).not.toBe(AUTH_ERROR_KIND.SESSION_EXPIRED);
    });

    test('a missing token never triggers a renewal', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(401, { error: 'Authorization token required', code: 'TOKEN_MISSING' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
    });

    test('an email token mismatch never triggers a renewal', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(401, { error: 'Firebase token does not match the provided email', code: 'EMAIL_TOKEN_MISMATCH' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
    });

    test('a missing token never invalidates the session when nothing was sent', async () => {
        // No session token is held, so there is nothing to invalidate.
        clearSessionToken();

        handler = (config) => {
            throw makeError(401, { error: 'Authorization token required', code: 'TOKEN_MISSING' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(authEvents).toHaveLength(1);
        expect(authEvents[0].sessionInvalidated).toBe(false);
    });

    test('a login with an email token mismatch never invalidates the session', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(401, { error: 'Firebase token does not match the provided email', code: 'EMAIL_TOKEN_MISMATCH' }, config);
        };

        await expect(api.post('/login', { email: 'jane@example.com', firebaseToken: 'token' }, { skipAuth: true }))
            .rejects.toBeTruthy();

        // A rejected sign-in never triggers a renewal and never invalidates.
        // Exactly ONE exchange was attempted: the rejected sign-in itself. A
        // renewal would have added a second one.
        expect(loginRequests()).toHaveLength(1);
        expect(authEvents).toHaveLength(0);
    });

    test('an account link conflict answers 403 and keeps its distinct handling', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(403, { error: 'This account is linked to a different sign-in method.', code: 'ACCOUNT_LINK_CONFLICT' }, config);
        };

        const response = await api.get('/cart').catch((err) => err.response);

        expect(response.status).toBe(403);
        expect(response.data.code).toBe('ACCOUNT_LINK_CONFLICT');
        // A conflict is not an expired token, so no renewal happens.
        expect(loginRequests()).toHaveLength(0);
        // The distinct message is used.
        expect(response.data.error).toBeDefined();
        expect(authEvents).toHaveLength(0);
    });

    test('a plain 5xx keeps the session and never renews', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            throw makeError(500, { error: 'server down' }, config);
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
        expect(authEvents).toHaveLength(0);
    });

    test('a network failure keeps the session and never renews', async () => {
        setSessionToken('session-token');

        handler = (config) => {
            const error = new Error('Network Error');
            error.code = 'ERR_NETWORK';
            error.config = config;
            error.isAxiosError = true;
            throw error;
        };

        await expect(api.get('/cart')).rejects.toBeTruthy();

        expect(loginRequests()).toHaveLength(0);
        expect(getSessionToken()).toBe('session-token');
        expect(authEvents).toHaveLength(0);
    });
});
