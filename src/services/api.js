import axios from 'axios';
import { getFreshIdToken } from './firebaseAuth';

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

/** Dispatched on `window` when the API rejects a request because the session is invalid. */
export const AUTH_ERROR_EVENT = 'mediMart:auth-error';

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

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const originalRequest = error.config;
        const requestUrl = originalRequest?.url || '';

        if (status === 401) {
            clearSessionToken();

            // A rejected login attempt is an expected auth failure, not a dead session.
            if (!requestUrl.includes('/login')) {
                window.dispatchEvent(
                    new CustomEvent(AUTH_ERROR_EVENT, {
                        detail: {
                            status,
                            message: 'Your session has expired. Please sign in again.',
                        },
                    })
                );
            }
        } else if (status === 403) {
            error.userMessage = 'You do not have permission to perform this action.';
        } else if (status >= 500) {
            error.userMessage = 'Our servers are having trouble right now. Please try again shortly.';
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
    if (error.response?.status === 404) {
        return 'The requested resource could not be found.';
    }

    return error.message || fallback;
};

export default api;
