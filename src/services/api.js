import axios from 'axios';
import { getFreshIdToken, getFirebaseAuth } from './firebaseAuth';
import endpoints from './endpoints';

/**
 * Base URL for every backend call. Configured through REACT_APP_API_BASE_URL so the
 * same bundle works locally, in staging and in production without code changes.
 */
export const API_BASE_URL = (process.env.REACT_APP_API_BASE_URL || 'http://localhost:3001').replace(/\/+$/, '');

/**
 * Authentication strategy for the request interceptor.
 *  - 'auto'     (default) Use the backend session token when available, otherwise a
 *                freshly fetched Firebase ID token.
 *  - 'session'  Always use the backend session token issued by POST /login.
 *  - 'firebase' Always use a freshly fetched Firebase ID token. Set this once the
 *                backend validates Firebase ID tokens directly (Firebase Admin SDK).
 */
const AUTH_MODE = (process.env.REACT_APP_AUTH_MODE || 'auto').toLowerCase();

/**
 * The backend session token is held in memory only. It is never written to
 * localStorage/sessionStorage, so it cannot be read by injected scripts.
 */
let sessionToken = null;

export const setSessionToken = (token) => {
    sessionToken = token || null;
};

export const getSessionToken = () => sessionToken;

export const clearSessionToken = () => {
    sessionToken = null;
};

/**
 * Dispatched on `window` when an API request could not be authorised.
 *
 * `detail.sessionInvalidated` tells the consumer whether the BACKEND session is
 * no longer trustworthy. The Firebase identity is never dropped because of an
 * API error - only a genuine Firebase sign-out clears it.
 */
export const AUTH_ERROR_EVENT = 'mediMart:auth-error';

/**
 * Dispatched on `window` when the backend session token was renewed.
 */
export const SESSION_RENEWED_EVENT = 'mediMart:session-renewed';

export const api = axios.create({
    baseURL: API_BASE_URL,
    timeout: 20000,
    headers: {
        'Content-Type': 'application/json',
    },
});

const resolveBearerToken = async () => {
    if (AUTH_MODE === 'firebase') {
        return getFreshIdToken();
    }
    if (AUTH_MODE === 'session') {
        return sessionToken;
    }
    // 'auto'
    if (sessionToken) {
        return sessionToken;
    }
    return getFreshIdToken();
};

api.interceptors.request.use(
    async (config) => {
        config.headers = config.headers || {};

        if (config.skipAuth !== true) {
            const bearer = await resolveBearerToken();
            if (bearer) {
                config.headers.Authorization = `Bearer ${bearer}`;
            }
        }
        return config;
    },
    (error) => Promise.reject(error)
);

/* -------------------------------------------------------------------------
 * Error classification
 * ---------------------------------------------------------------------- */

/**
 * The kinds of failure the API layer distinguishes.
 */
export const AUTH_ERROR_KIND = {
    /** The backend session token is no longer valid and can be renewed. */
    SESSION_EXPIRED: 'SESSION_EXPIRED',
    /** The request was not authorised and renewing the session will not help. */
    UNAUTHORIZED: 'UNAUTHORIZED',
    /** The account is known but is not allowed to perform the operation. */
    FORBIDDEN: 'FORBIDDEN',
    /** The backend failed. The session may still be perfectly valid. */
    SERVER_ERROR: 'SERVER_ERROR',
    /** The request never reached the backend. */
    NETWORK: 'NETWORK',
    /** Any other HTTP failure. */
    HTTP_ERROR: 'HTTP_ERROR',
};

/**
 * The authentication error codes the backend returns.
 *
 * The backend sends an explicit code, so the frontend never has to guess what
 * a failure means from the status code alone.
 */
export const AUTH_ERROR_CODE = {
    /** The request carried no bearer token at all. */
    TOKEN_MISSING: 'TOKEN_MISSING',
    /** The backend session token expired and can be renewed. */
    TOKEN_EXPIRED: 'TOKEN_EXPIRED',
    /** The backend session token is malformed or was never issued by us. */
    TOKEN_INVALID: 'TOKEN_INVALID',
    /** The backend session token was revoked. */
    TOKEN_REVOKED: 'TOKEN_REVOKED',
    /** The email address is already linked to a different account. */
    ACCOUNT_LINK_CONFLICT: 'ACCOUNT_LINK_CONFLICT',
    /** The Firebase email address is not verified yet. */
    ACCOUNT_EMAIL_UNVERIFIED: 'ACCOUNT_EMAIL_UNVERIFIED',
    /** The Firebase token does not belong to the email that was supplied. */
    EMAIL_TOKEN_MISMATCH: 'EMAIL_TOKEN_MISMATCH',
    /**
     * Authentication is temporarily unavailable.
     *
     * This is the backend's CANONICAL code (backend `middleware/auth.js`).
     */
    SERVICE_UNAVAILABLE: 'AUTH_SERVICE_UNAVAILABLE',
    /**
     * Legacy alias.
     *
     * Older backend builds answered with this code. It is still recognised so
     * a mixed deployment never loses the specific message, but the backend
     * never sends it.
     */
    LEGACY_SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
};

/**
 * The codes that mean "the authentication service could not answer".
 *
 * Both the canonical code and the legacy alias are recognised.
 */
export const SERVICE_UNAVAILABLE_CODES = [
    AUTH_ERROR_CODE.SERVICE_UNAVAILABLE,
    AUTH_ERROR_CODE.LEGACY_SERVICE_UNAVAILABLE,
];

/**
 * Reads the backend authentication error code from a failed response.
 *
 * @returns {string} the upper-cased code, or an empty string when the
 *                   response carries no code.
 */
export const getAuthErrorCode = (error) => {
    const data = error?.response?.data;
    const code = data?.code || data?.errorCode || data?.error_code || '';
    return typeof code === 'string' ? code.toUpperCase() : '';
};

/** Explicit markers the backend sends to say "the session token expired". */
const EXPIRED_TOKEN_CODES = [AUTH_ERROR_CODE.TOKEN_EXPIRED, 'JWT_EXPIRED', 'SESSION_EXPIRED'];
const EXPIRED_TOKEN_PATTERN = /(token|jwt|session)\s+(has\s+|is\s+|was\s+)?expired|expired\s+(token|jwt|session)/i;

/**
 * Classifies an Axios error so the session handling can react to the KIND of
 * failure instead of to the status code alone.
 *
 * A 5xx or a network failure NEVER invalidates the session: the session is
 * still valid, the backend simply could not answer.
 *
 * An explicit backend code always wins over the message, so a `TOKEN_INVALID`
 * or a `TOKEN_REVOKED` response is never mistaken for an expired token.
 */
export const classifyAuthError = (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data;
    const code = getAuthErrorCode(error);
    const message = String(data?.error || data?.message || '');

    if (status === 401) {
        if (code) {
            return EXPIRED_TOKEN_CODES.includes(code)
                ? AUTH_ERROR_KIND.SESSION_EXPIRED
                : AUTH_ERROR_KIND.UNAUTHORIZED;
        }
        if (EXPIRED_TOKEN_PATTERN.test(message)) {
            return AUTH_ERROR_KIND.SESSION_EXPIRED;
        }
        return AUTH_ERROR_KIND.UNAUTHORIZED;
    }
    if (status === 403) return AUTH_ERROR_KIND.FORBIDDEN;
    if (status >= 500) return AUTH_ERROR_KIND.SERVER_ERROR;
    if (!error?.response) return AUTH_ERROR_KIND.NETWORK;
    return AUTH_ERROR_KIND.HTTP_ERROR;
};

/**
 * The backend sends an explicit `code: 'TOKEN_EXPIRED'` when the backend
 * session token has expired, so an expired token no longer has to be guessed
 * from the status code.
 *
 * Only that explicit signal renews the backend session. A malformed token
 * (`TOKEN_INVALID`), a revoked token (`TOKEN_REVOKED`), a 403 role denial, a
 * network failure and a 5xx response never trigger a renewal.
 */
export const BACKEND_JWT_EXPIRY_IS_AMBIGUOUS = false;



/* -------------------------------------------------------------------------
 * Session renewal
 * ---------------------------------------------------------------------- */

/** The in-flight renewal, so concurrent 401s share ONE exchange. */
let renewalInFlight = null;
/** Set after a failed renewal, so a broken backend cannot cause a loop. */
let renewalBlocked = false;

export const isRenewalBlocked = () => renewalBlocked;

/** Clears the "do not renew" guard. Called after a successful exchange. */
export const resetRenewalGuard = () => {
    renewalBlocked = false;
};

/**
 * Renews the backend session token.
 *
 * The Firebase identity is the source of truth, so the renewal exchanges a
 * FRESH Firebase ID token for a new backend session token through the same
 * `POST /login` endpoint the sign-in flow uses.
 *
 * Concurrent callers share one in-flight renewal, and a failed renewal blocks
 * further renewals until the next successful exchange, so a broken backend
 * can never produce a renewal loop.
 */
export const renewBackendSession = async () => {
    if (renewalInFlight) return renewalInFlight;

    const operation = (async () => {
        const currentUser = getFirebaseAuth()?.currentUser;
        if (!currentUser) {
            throw new Error('There is no signed-in Firebase user to renew the backend session with.');
        }
        const firebaseToken = await getFreshIdToken(true);
        if (!firebaseToken) {
            throw new Error('A fresh Firebase ID token could not be obtained.');
        }
        const response = await api.post(
            endpoints.login,
            { email: currentUser.email, firebaseToken },
            { skipAuth: true }
        );
        const data = response?.data || {};
        if (!data.token) {
            throw new Error('The backend did not return a session token.');
        }
        setSessionToken(data.token);
        window.dispatchEvent(
            new CustomEvent(SESSION_RENEWED_EVENT, {
                detail: { token: data.token, admin: Boolean(data.admin) },
            })
        );
        return { token: data.token, admin: Boolean(data.admin) };
    })();

    renewalInFlight = operation;
    const settle = () => {
        if (renewalInFlight === operation) renewalInFlight = null;
    };
    operation.then(
        () => {
            renewalBlocked = false;
            settle();
        },
        () => {
            renewalBlocked = true;
            settle();
        }
    );
    return operation;
};

api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const status = error?.response?.status;
        const originalRequest = error?.config;
        const requestUrl = originalRequest?.url || '';

        if (status === 401) {
            const kind = classifyAuthError(error);
            // A rejected sign-in is an expected auth failure, not a dead session.
            const isLoginRequest = requestUrl.includes('/login');
            const wasAuthenticated = Boolean(getSessionToken());
            const mayRenew =
                !isLoginRequest &&
                !originalRequest?.skipAuth &&
                wasAuthenticated &&
                !originalRequest?._authRenewed &&
                !renewalBlocked &&
                (kind === AUTH_ERROR_KIND.SESSION_EXPIRED || BACKEND_JWT_EXPIRY_IS_AMBIGUOUS);

            if (mayRenew) {
                // The original request is retried AT MOST ONCE after a renewal.
                originalRequest._authRenewed = true;
                try {
                    await renewBackendSession();
                    return api(originalRequest);
                } catch (renewalError) {
                    // The session could not be restored. The role and the
                    // profile are dropped by the consumer, but the Firebase
                    // identity survives so the user can sign in again.
                    window.dispatchEvent(
                        new CustomEvent(AUTH_ERROR_EVENT, {
                            detail: {
                                status,
                                kind: classifyAuthError(renewalError),
                                sessionInvalidated: true,
                                message: 'Your session could not be renewed. Please sign in again.',
                            },
                        })
                    );
                    return Promise.reject(error);
                }
            }

            if (!isLoginRequest) {
                window.dispatchEvent(
                    new CustomEvent(AUTH_ERROR_EVENT, {
                        detail: {
                            status,
                            kind,
                            // Without a session token there was nothing to
                            // invalidate, so the profile is still trustworthy.
                            sessionInvalidated: wasAuthenticated,
                            message:
                                kind === AUTH_ERROR_KIND.SESSION_EXPIRED
                                    ? 'Your session has expired. Please sign in again.'
                                    : 'You are not authorised to perform this action.',
                        },
                    })
                );
            }
        } else if (status === 403) {
            const code = getAuthErrorCode(error);
            error.userMessage =
                code === AUTH_ERROR_CODE.ACCOUNT_EMAIL_UNVERIFIED
                    ? 'You need to verify your email address before you can use this account.'
                    : code === AUTH_ERROR_CODE.ACCOUNT_LINK_CONFLICT
                        ? 'This email address is already linked to a different MediMart account.'
                        : 'You do not have permission to perform this action.';
        } else if (status >= 500) {
            // A 5xx never invalidates the session: the Firebase identity and
            // the backend session stay exactly as they were. Only the message
            // becomes more specific for a service-unavailable answer.
            const code = getAuthErrorCode(error);
            error.userMessage = SERVICE_UNAVAILABLE_CODES.includes(code)
                ? 'Signing in is temporarily unavailable. Please try again shortly.'
                : 'Our servers are having trouble right now. Please try again shortly.';
        }

        return Promise.reject(error);
    }
);

/**
 * Normalises an Axios error into a message that is safe to show to a user.
 */
export const getApiErrorMessage = (error, fallback = 'Something went wrong. Please try again.') => {
    if (!error) return fallback;
    if (error.userMessage) return error.userMessage;

    const responseData = error.response?.data;
    if (typeof responseData === 'string' && responseData.trim()) {
        return responseData;
    }
    if (responseData?.error) return responseData.error;
    if (responseData?.message) return responseData.message;

    if (error.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error.code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }
    if (error.response?.status === 401) {
        return 'Your session has expired. Please sign in again.';
    }
    if (error.response?.status === 404) {
        return 'The requested resource could not be found.';
    }

    return error.message || fallback;
};

export default api;

