import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { act } from 'react';
import useFirebase from './useFirebase';
import api, {
    setSessionToken,
    clearSessionToken,
    getSessionToken,
    getAuthErrorCode,
    AUTH_ERROR_EVENT,
    SESSION_RENEWED_EVENT,
} from '../services/api';
import {
    getCurrentUserProfile,
    getDoctorApplicationStatus,
} from '../services/doctorApplicationsService';
import { __firebaseUser as mockFirebaseUser } from '../services/firebaseAuth';
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    signOut,
} from 'firebase/auth';

let authStateListener;
/** The backend session token the mocked API module currently holds. */
let mockSessionToken = null;

jest.mock('firebase/auth', () => ({
    createUserWithEmailAndPassword: jest.fn(),
    sendEmailVerification: jest.fn(),
    sendPasswordResetEmail: jest.fn(),
    signInWithEmailAndPassword: jest.fn(),
    updateProfile: jest.fn(),
    signOut: jest.fn(),
    onAuthStateChanged: jest.fn((auth, callback) => {
        authStateListener = callback;
        return () => {};
    }),
}));

/**
 * The Firebase account is created INSIDE the factory, because the factory
 * runs while the modules are imported and the fixture would not be
 * initialised yet.
 */
jest.mock('../services/firebaseAuth', () => {
    const firebaseUser = {
        uid: 'firebase-uid-1',
        email: 'jane@example.com',
        displayName: 'Dr Jane Doe',
        // A plain function, so CRA's `resetMocks` cannot strip it.
        getIdToken: async () => 'firebase-id-token',
    };

    return {
        __esModule: true,
        getFirebaseAuth: () => ({ currentUser: firebaseUser }),
        getFreshIdToken: jest.fn(async () => 'firebase-id-token'),
        initializeFirebase: jest.fn(),
        __firebaseUser: firebaseUser,
    };
});

jest.mock('../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        patch: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    setSessionToken: jest.fn(),
    clearSessionToken: jest.fn(),
    getSessionToken: jest.fn(),
    getAuthErrorCode: jest.fn(),
    AUTH_ERROR_CODE: {
        TOKEN_MISSING: 'TOKEN_MISSING',
        TOKEN_EXPIRED: 'TOKEN_EXPIRED',
        TOKEN_INVALID: 'TOKEN_INVALID',
        TOKEN_REVOKED: 'TOKEN_REVOKED',
        ACCOUNT_LINK_CONFLICT: 'ACCOUNT_LINK_CONFLICT',
        ACCOUNT_EMAIL_UNVERIFIED: 'ACCOUNT_EMAIL_UNVERIFIED',
        EMAIL_TOKEN_MISMATCH: 'EMAIL_TOKEN_MISMATCH',
        SERVICE_UNAVAILABLE: 'AUTH_SERVICE_UNAVAILABLE',
        LEGACY_SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
    },
    AUTH_ERROR_EVENT: 'mediMart:auth-error',
    SESSION_RENEWED_EVENT: 'mediMart:session-renewed',
    resetRenewalGuard: jest.fn(),
}));

jest.mock('../services/doctorApplicationsService', () => ({
    __esModule: true,
    getCurrentUserProfile: jest.fn(),
    getDoctorApplicationStatus: jest.fn(),
    isNoDoctorApplicationError: (error) =>
        error?.response?.status === 404 &&
        error?.response?.data?.error === 'No doctor application found for this account',
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

/**
 * Renders the auth hook and exposes its latest value to the assertions.
 *
 * The returned holder is named `view` at the call sites because the
 * `testing-library/render-result-naming-convention` rule treats every value
 * that comes from a function wrapping `render()` as a render result.
 */
const renderHookValue = () => {
    const result = { current: null };

    const Probe = () => {
        result.current = useFirebase();
        return null;
    };

    render(<Probe />);
    return result;
};

/** A promise that can be settled from the outside. */
const deferred = () => {
    let resolve;
    let reject;
    const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

/** The requests that were aimed at the backend login endpoint. */
const loginCalls = () => api.post.mock.calls.filter(([url]) => url === '/login');

/** A backend profile payload. */
const profileFor = (role, email = 'jane@example.com') => ({
    _id: 'user-1',
    email,
    name: 'Dr Jane Doe',
    role,
    firebaseUid: 'firebase-uid-1',
});

beforeEach(() => {
    jest.clearAllMocks();
    authStateListener = null;
    mockSessionToken = null;

    // The Firebase fixture is shared, so it is restored for every test.
    mockFirebaseUser.uid = 'firebase-uid-1';
    mockFirebaseUser.email = 'jane@example.com';
    mockFirebaseUser.displayName = 'Dr Jane Doe';
    // The Firebase email address starts out unverified.
    mockFirebaseUser.emailVerified = false;
    // A jest mock, so the tests can assert on the token requests and make
    // them fail on demand.
    mockFirebaseUser.getIdToken = jest.fn(async () => 'firebase-id-token');
    createUserWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    sendEmailVerification.mockResolvedValue(undefined);
    sendPasswordResetEmail.mockResolvedValue(undefined);

    api.post.mockResolvedValue({ data: { token: 'session-token', admin: false } });
    setSessionToken.mockImplementation((token) => {
        mockSessionToken = token;
    });
    clearSessionToken.mockImplementation(() => {
        mockSessionToken = null;
    });
    getSessionToken.mockImplementation(() => mockSessionToken);
    getAuthErrorCode.mockImplementation((error) => {
        const code = error?.response?.data?.code || '';
        return typeof code === 'string' ? code.toUpperCase() : '';
    });
    signInWithEmailAndPassword.mockResolvedValue({ user: mockFirebaseUser });
    signOut.mockResolvedValue(undefined);
    getCurrentUserProfile.mockResolvedValue(profileFor('User'));
    getDoctorApplicationStatus.mockResolvedValue({ verificationStatus: 'approved' });

    // CRA enables `resetMocks`, so the implementations of the mocked modules
    // are restored for every test.
    onAuthStateChanged.mockImplementation((auth, callback) => {
        authStateListener = callback;
        return () => {};
    });
});

describe('useFirebase profile refresh', () => {
    test('loads the database-backed profile once the session exists', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        expect(getCurrentUserProfile).toHaveBeenCalledTimes(1);
        expect(api.get).not.toHaveBeenCalled();
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.profile.email).toBe('jane@example.com');
        expect(view.current.profileLoaded).toBe(true);
    });

    test('updates the role from User to Doctor after a profile refresh', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('User'));
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));

        // The administrator approves the application in the meantime.
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));

        await act(async () => {
            await view.current.refreshProfile();
        });

        await waitFor(() => expect(view.current.role).toBe('Doctor'));
        expect(view.current.profile.role).toBe('Doctor');
    });

    test('keeps the Admin role and the admin flag', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('Admin'));
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.role).toBe('Admin'));
        expect(view.current.admin).toBe(true);
    });

    test('does not sign the user out when the profile request fails', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        getCurrentUserProfile.mockRejectedValue(new Error('network down'));

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(getCurrentUserProfile).toHaveBeenCalled());
        // The Firebase session is untouched.
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBe('session-token');
        expect(view.current.profile).toBeNull();

        consoleError.mockRestore();
    });

    test('finishes the profile lookup after a failure instead of waiting forever', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        getCurrentUserProfile.mockRejectedValue(new Error('network down'));

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        // The lookup has ended, so a route guard can decide to deny the
        // access rather than spin on a profile that will never arrive.
        await waitFor(() => expect(view.current.profileLoaded).toBe(true));
        expect(view.current.role).toBe('');
        // The failure is retryable.
        expect(view.current.profileError).toBeTruthy();
        expect(typeof view.current.retryProfile).toBe('function');

        consoleError.mockRestore();
    });

    test('does not request the profile twice during one authentication transition', async () => {
        renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
            await authStateListener(mockFirebaseUser);
        });

        expect(getCurrentUserProfile).toHaveBeenCalledTimes(1);
    });

    test('exposes the refresh method through the hook', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        expect(typeof view.current.refreshProfile).toBe('function');
    });

    test('never trusts a role that was cached in localStorage', async () => {
        window.localStorage.setItem('role', 'Admin');
        window.localStorage.setItem('userRole', 'Doctor');

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        // The role is the one the backend reported, never the cached one.
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.admin).toBe(false);
    });
});

describe('useFirebase session lifecycle', () => {
    test('performs exactly one POST /login during a normal login', async () => {
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        // The auth listener reports the very same account afterwards.
        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        expect(loginCalls()).toHaveLength(1);
        expect(getCurrentUserProfile).toHaveBeenCalledTimes(1);
        expect(view.current.token).toBe('session-token');
    });

    test('restores the backend session after a browser refresh', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        // A refresh restores the session with exactly one exchange.
        expect(loginCalls()).toHaveLength(1);
        expect(getCurrentUserProfile).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.token).toBe('session-token');
        expect(view.current.user.email).toBe('jane@example.com');
    });

    test('a temporary backend failure does not sign the user out', async () => {
        api.post.mockRejectedValue({ response: { status: 500, data: { error: 'server down' } } });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        // The Firebase identity survives a backend outage.
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.authError).toBeTruthy();
        expect(view.current.token).toBeNull();
    });

    test('a logout during an in-flight login does not restore the old session', async () => {
        const exchange = deferred();
        api.post.mockImplementation(() => exchange.promise);
        const view = renderHookValue();

        let loginPromise;
        await act(async () => {
            loginPromise = view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        await act(async () => {
            await view.current.logout();
        });

        await act(async () => {
            exchange.resolve({ data: { token: 'session-token', admin: false } });
            await loginPromise;
        });

        expect(view.current.user.email).toBeUndefined();
        expect(view.current.token).toBeNull();
        expect(mockSessionToken).toBeNull();
    });

    test('a stale profile response cannot overwrite the current role', async () => {
        const profile = deferred();
        let profileStarted;
        const started = new Promise((resolve) => {
            profileStarted = resolve;
        });
        getCurrentUserProfile.mockImplementation(() => {
            profileStarted();
            return profile.promise;
        });
        const view = renderHookValue();

        let pending;
        await act(async () => {
            pending = authStateListener(mockFirebaseUser);
            // Wait until the profile request has started, so the account it
            // belongs to has already been captured.
            await started;
        });

        // The account changes while the profile request is still running.
        mockFirebaseUser.uid = 'firebase-uid-2';
        mockFirebaseUser.email = 'other@example.com';

        await act(async () => {
            profile.resolve(profileFor('Admin'));
            await pending;
        });

        expect(view.current.role).toBe('');
        expect(view.current.admin).toBe(false);
    });
});

describe('useFirebase logout', () => {
    test('reports a successful sign-out and clears the local session', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.token).toBe('session-token');

        let result;
        await act(async () => {
            result = await view.current.logout();
        });

        // The outcome is explicit, so a caller can never mistake it for a
        // failed sign-out.
        expect(result).toEqual({ success: true });
        expect(signOut).toHaveBeenCalledTimes(1);

        // The whole local session is gone.
        expect(view.current.user.email).toBeUndefined();
        expect(view.current.token).toBeNull();
        expect(view.current.role).toBe('');
        expect(view.current.profile).toBeNull();
        expect(view.current.admin).toBe(false);
        expect(mockSessionToken).toBeNull();
        expect(view.current.authError).toBe('');
    });

    test('reports a failed sign-out and keeps the signed-in state', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        signOut.mockRejectedValue({ code: 'auth/network-request-failed' });

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));

        let result;
        await act(async () => {
            result = await view.current.logout();
        });

        // The failure is never reported as a successful sign-out.
        expect(result.success).toBe(false);
        expect(result.error).toBeTruthy();
        expect(view.current.authError).toBeTruthy();
        expect(view.current.authError).not.toContain('undefined');

        // Firebase still considers the account signed in, so the interface
        // must NOT claim that it is unauthenticated.
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBe('session-token');
        expect(view.current.role).toBe('User');
        expect(view.current.admin).toBe(false);
        expect(mockSessionToken).toBe('session-token');

        consoleError.mockRestore();
    });

    test('does not start a second sign-out while one is in flight', async () => {
        const pending = deferred();
        signOut.mockImplementation(() => pending.promise);

        const view = renderHookValue();

        let first;
        let second;
        await act(async () => {
            first = view.current.logout();
            second = view.current.logout();
        });

        // The second call joins the running sign-out.
        expect(signOut).toHaveBeenCalledTimes(1);

        await act(async () => {
            pending.resolve();
            await Promise.all([first, second]);
        });

        expect(signOut).toHaveBeenCalledTimes(1);
        expect(view.current.user.email).toBeUndefined();
    });

    test('a failed sign-out never clears the session of a signed-in account', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        signOut.mockRejectedValue(new Error('network down'));

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));

        await act(async () => {
            await view.current.logout();
        });

        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBe('session-token');

        consoleError.mockRestore();
    });
});

describe('useFirebase roles and sign-out', () => {
    test.each([
        ['User', false],
        ['Admin', true],
        ['Doctor', false],
    ])('restores the %s role', async (role, isAdmin) => {
        getCurrentUserProfile.mockResolvedValue(profileFor(role));
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.role).toBe(role));
        expect(view.current.admin).toBe(isAdmin);
    });

    test('a genuine Firebase sign-out clears the session and the profile', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.token).toBe('session-token');

        await act(async () => {
            await authStateListener(null);
        });

        expect(view.current.user.email).toBeUndefined();
        expect(view.current.token).toBeNull();
        expect(view.current.role).toBe('');
        expect(view.current.profile).toBeNull();
        expect(view.current.admin).toBe(false);
        expect(mockSessionToken).toBeNull();
    });

    test('preserves the requested destination after login', async () => {
        const navigate = jest.fn();
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: { from: '/dashboard' } }, navigate);
        });

        expect(navigate).toHaveBeenCalledWith('/dashboard');
    });

    test('a genuine authentication failure stays visible', async () => {
        signInWithEmailAndPassword.mockRejectedValue({ code: 'auth/wrong-password' });
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'wrong-password', { state: {} }, jest.fn());
        });

        expect(view.current.authError).toContain('wrong-password');
        expect(view.current.user.email).toBeUndefined();
    });

    test('does not report a false "User not found" after a successful login', async () => {
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authError).toBe('');
        expect(view.current.authError).not.toContain('User not found');
    });

    test('an invalidated backend session keeps the Firebase identity but drops the role', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));

        await act(async () => {
            window.dispatchEvent(
                new CustomEvent(AUTH_ERROR_EVENT, {
                    detail: {
                        status: 401,
                        kind: 'UNAUTHORIZED',
                        sessionInvalidated: true,
                        message: 'Your session could not be renewed. Please sign in again.',
                    },
                })
            );
        });

        // The Firebase identity survives, but no stale role does.
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBeNull();
        expect(view.current.role).toBe('');
        expect(view.current.admin).toBe(false);
    });

    test('a renewed session is reflected in the hook state', async () => {
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await act(async () => {
            window.dispatchEvent(
                new CustomEvent(SESSION_RENEWED_EVENT, {
                    detail: { token: 'renewed-session-token', admin: false },
                })
            );
        });

        expect(view.current.token).toBe('renewed-session-token');
        expect(view.current.authError).toBe('');
    });
});

describe('useFirebase registration', () => {
    /** Answers the account creation and the session exchange separately. */
    const mockRegistrationEndpoints = () => {
        api.post.mockImplementation((url) => {
            if (url === '/users') {
                return Promise.resolve({ data: { insertedId: 'user-1' } });
            }
            return Promise.resolve({ data: { token: 'session-token', admin: false } });
        });
    };

    test('creates the account with the Firebase ID token of the signed-in user', async () => {
        mockRegistrationEndpoints();
        const view = renderHookValue();

        await act(async () => {
            await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
        });

        const usersCall = api.post.mock.calls.find(([url]) => url === '/users');
        expect(usersCall).toBeDefined();
        const [url, body, config] = usersCall;
        expect(url).toBe('/users');
        expect(body.firebaseToken).toBe('firebase-id-token');
        expect(body.email).toBe('jane@example.com');
        expect(body.name).toBe('Dr Jane Doe');
        expect(body.role).toBe('User');
        // The existing skipAuth behaviour is preserved.
        expect(config).toEqual({ skipAuth: true });
        // The token comes from the authenticated Firebase user.
        expect(mockFirebaseUser.getIdToken).toHaveBeenCalled();
    });

    test('does not create an account when the Firebase token cannot be obtained', async () => {
        mockRegistrationEndpoints();
        mockFirebaseUser.getIdToken.mockRejectedValueOnce(new Error('network down'));
        const view = renderHookValue();

        await act(async () => {
            const result = await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
            expect(result).toBe(false);
        });

        expect(api.post.mock.calls.filter(([url]) => url === '/users')).toHaveLength(0);
        expect(view.current.authError).toBeTruthy();
    });

    test('never writes the Firebase token to the console', async () => {
        const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
        const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
        mockRegistrationEndpoints();
        const view = renderHookValue();

        await act(async () => {
            await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
        });

        const logged = JSON.stringify([...logSpy.mock.calls, ...errorSpy.mock.calls]);
        expect(logged).not.toContain('firebase-id-token');

        logSpy.mockRestore();
        errorSpy.mockRestore();
    });

    test('stays compatible with the backend registration response', async () => {
        mockRegistrationEndpoints();
        const view = renderHookValue();

        await act(async () => {
            const result = await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
            expect(result).toBe(true);
        });

        expect(view.current.token).toBe('session-token');
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.authError).toBe('');
    });

    test('does not create duplicate login exchanges during a registration', async () => {
        mockRegistrationEndpoints();
        const view = renderHookValue();

        await act(async () => {
            await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
        });
        // The auth listener reports the very same account afterwards.
        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        expect(api.post.mock.calls.filter(([url]) => url === '/login')).toHaveLength(1);
        expect(api.post.mock.calls.filter(([url]) => url === '/users')).toHaveLength(1);
    });

    test('does not sign in before the account exists', async () => {
        let accountCreated = false;
        api.post.mockImplementation((url) => {
            if (url === '/users') {
                return new Promise((resolve) => {
                    setTimeout(() => {
                        accountCreated = true;
                        resolve({ data: { insertedId: 'user-1' } });
                    }, 10);
                });
            }
            return Promise.resolve({ data: { token: 'session-token', admin: false } });
        });
        const view = renderHookValue();

        let pending;
        await act(async () => {
            pending = view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
            // The auth listener fires while the account is still being created.
            await authStateListener(mockFirebaseUser);
        });

        // The listener must not have started a session for a missing account.
        expect(api.post.mock.calls.filter(([url]) => url === '/login')).toHaveLength(0);

        await act(async () => {
            await pending;
        });

        expect(accountCreated).toBe(true);
        expect(api.post.mock.calls.filter(([url]) => url === '/login')).toHaveLength(1);
        expect(api.post.mock.calls.filter(([url]) => url === '/users')).toHaveLength(1);
    });

    test('allows a new unverified user to register', async () => {
        mockRegistrationEndpoints();
        // The Firebase account has not verified its email address.
        mockFirebaseUser.emailVerified = false;
        const view = renderHookValue();

        await act(async () => {
            const result = await view.current.registerUser('jane@example.com', 'password123', 'Dr Jane Doe');
            expect(result).toBe(true);
        });

        expect(view.current.authError).toBe('');
        expect(view.current.authErrorCode).toBe('');
        expect(api.post.mock.calls.filter(([url]) => url === '/users')).toHaveLength(1);
    });
});

describe('useFirebase email verification', () => {
    /** Makes the backend refuse the sign-in with an explicit code. */
    const rejectLoginWith = (status, code, message) => {
        api.post.mockRejectedValue({ response: { status, data: { error: message, code } } });
    };

    test('explains that email verification is required', async () => {
        rejectLoginWith(403, 'ACCOUNT_EMAIL_UNVERIFIED', 'Email address is not verified');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('ACCOUNT_EMAIL_UNVERIFIED');
        expect(view.current.authError).toMatch(/verify your email/i);
        // The internal backend text is never shown.
        expect(view.current.authError).not.toContain('Email address is not verified');
    });

    test('keeps the Firebase identity when the account email is not verified', async () => {
        rejectLoginWith(403, 'ACCOUNT_EMAIL_UNVERIFIED', 'Email address is not verified');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBeNull();
    });

    test('gives an account link conflict its own message', async () => {
        // The live backend answers an account link conflict with HTTP 403 and
        // the ACCOUNT_LINK_CONFLICT code.
        rejectLoginWith(403, 'ACCOUNT_LINK_CONFLICT', 'conflict');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('ACCOUNT_LINK_CONFLICT');
        expect(view.current.authError).toMatch(/already linked/i);
        // It is a different message than the verification one.
        expect(view.current.authError).not.toMatch(/verify your email/i);
    });

    test('can resend the verification email', async () => {
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resendVerificationEmail();
            expect(sent).toBe(true);
        });

        expect(sendEmailVerification).toHaveBeenCalledWith(mockFirebaseUser);
        expect(view.current.verificationMessage).toMatch(/verification email has been sent/i);
    });

    test('resending the verification email creates no account', async () => {
        const view = renderHookValue();

        await act(async () => {
            await view.current.resendVerificationEmail();
        });

        expect(api.post).not.toHaveBeenCalled();
        expect(api.get).not.toHaveBeenCalled();
    });

    test('explains that a verified address needs no new email', async () => {
        mockFirebaseUser.emailVerified = true;
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resendVerificationEmail();
            expect(sent).toBe(false);
        });

        expect(sendEmailVerification).not.toHaveBeenCalled();
        expect(view.current.verificationMessage).toMatch(/already verified/i);
    });

    test('explains an unverified address that blocked the profile load', async () => {
        getCurrentUserProfile.mockRejectedValue({
            response: { status: 403, data: { error: 'Email address is not verified', code: 'ACCOUNT_EMAIL_UNVERIFIED' } },
        });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.profileError).toBeTruthy());
        expect(view.current.authErrorCode).toBe('ACCOUNT_EMAIL_UNVERIFIED');
        expect(view.current.profileError).toMatch(/verify your email/i);
        // The internal backend text is never shown.
        expect(view.current.profileError).not.toContain('Email address is not verified');
        // The Firebase identity is untouched.
        expect(view.current.user.email).toBe('jane@example.com');
    });
});

describe('useFirebase backend error codes', () => {
    /** Makes the backend refuse the sign-in with an explicit code. */
    const rejectLoginWith = (status, code, message) => {
        api.post.mockRejectedValue({ response: { status, data: { error: message, code } } });
    };

    test('explains that authentication is temporarily unavailable', async () => {
        rejectLoginWith(503, 'AUTH_SERVICE_UNAVAILABLE', 'Authentication service is not configured on this server.');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('AUTH_SERVICE_UNAVAILABLE');
        expect(view.current.authError).toMatch(/temporarily unavailable/i);
        // The internal backend text is never shown.
        expect(view.current.authError).not.toContain('Authentication service is not configured');
        // The Firebase identity survives a service outage.
        expect(view.current.user.email).toBe('jane@example.com');
    });

    test('recognises the legacy SERVICE_UNAVAILABLE alias', async () => {
        rejectLoginWith(503, 'SERVICE_UNAVAILABLE', 'Authentication service is not configured on this server.');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('SERVICE_UNAVAILABLE');
        expect(view.current.authError).toMatch(/temporarily unavailable/i);
        expect(view.current.user.email).toBe('jane@example.com');
    });

    test('explains that the session could not be verified', async () => {
        rejectLoginWith(401, 'TOKEN_MISSING', 'Authorization token required');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('TOKEN_MISSING');
        expect(view.current.authError).toMatch(/could not be verified/i);
        expect(view.current.authError).not.toContain('Authorization token required');
        // The Firebase identity is never dropped by an authentication error.
        expect(view.current.user.email).toBe('jane@example.com');
    });

    test('explains that the sign-in details did not match', async () => {
        rejectLoginWith(401, 'EMAIL_TOKEN_MISMATCH', 'Firebase token does not match the provided email');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('EMAIL_TOKEN_MISMATCH');
        expect(view.current.authError).toMatch(/did not match/i);
        expect(view.current.authError).not.toContain('Firebase token does not match');
        expect(view.current.user.email).toBe('jane@example.com');
    });

    test('keeps the account link conflict message distinct on HTTP 403', async () => {
        rejectLoginWith(403, 'ACCOUNT_LINK_CONFLICT', 'This account is linked to a different sign-in method.');
        const view = renderHookValue();

        await act(async () => {
            await view.current.loginUser('jane@example.com', 'password123', { state: {} }, jest.fn());
        });

        expect(view.current.authErrorCode).toBe('ACCOUNT_LINK_CONFLICT');
        expect(view.current.authError).toMatch(/already linked/i);
        // It is neither the verification nor the expiry message.
        expect(view.current.authError).not.toMatch(/verify your email/i);
        expect(view.current.authError).not.toMatch(/has expired/i);
        expect(view.current.user.email).toBe('jane@example.com');
    });
});

describe('useFirebase password reset', () => {
    /** The generic wording that is shown for an accepted reset request. */
    const GENERIC_MESSAGE =
        'If an account exists for that email address, a password reset link will be sent.';

    let consoleError;

    beforeEach(() => {
        // The reset flow logs the failure code on purpose, so the noise is
        // silenced for the whole block.
        consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
        consoleError.mockRestore();
    });

    /** Makes Firebase refuse the reset request with the given code. */
    const rejectResetWith = (code) => {
        sendPasswordResetEmail.mockRejectedValue({ code });
    };

    test('sends the reset email through Firebase', async () => {
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resetPassword('jane@example.com');
            expect(sent).toBe(true);
        });

        expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
        expect(sendPasswordResetEmail).toHaveBeenCalledWith(
            expect.anything(),
            'jane@example.com'
        );
        expect(view.current.resetMessage).toBe(GENERIC_MESSAGE);
        expect(view.current.resetError).toBe('');
    });

    test('never calls the backend for a password reset', async () => {
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(api.post).not.toHaveBeenCalled();
        expect(api.get).not.toHaveBeenCalled();
        // The backend session is never touched either.
        expect(view.current.token).toBeNull();
        expect(view.current.user.email).toBeUndefined();
    });

    test('does not change the global authentication loading state', async () => {
        const view = renderHookValue();
        const before = view.current.isLoading;

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(view.current.isLoading).toBe(before);
    });

    test('reports a missing account with the very same generic message', async () => {
        rejectResetWith('auth/user-not-found');
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resetPassword('jane@example.com');
            expect(sent).toBe(true);
        });

        expect(view.current.resetMessage).toBe(GENERIC_MESSAGE);
        // The account existence is never revealed.
        expect(view.current.resetError).toBe('');
        expect(view.current.resetMessage).not.toMatch(/not found|no account|does not exist/i);
    });

    test('explains an invalid email address', async () => {
        rejectResetWith('auth/invalid-email');
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resetPassword('jane@example.com');
            expect(sent).toBe(false);
        });

        expect(view.current.resetError).toMatch(/valid email address/i);
        expect(view.current.resetMessage).toBe('');
    });

    test('asks the user to wait when too many requests were sent', async () => {
        rejectResetWith('auth/too-many-requests');
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(view.current.resetError).toMatch(/wait a moment/i);
    });

    test('explains that password reset is unavailable when Firebase is misconfigured', async () => {
        rejectResetWith('auth/invalid-api-key');
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(view.current.resetError).toMatch(/temporarily unavailable/i);
    });

    test('asks the user to check the connection when the request never reached Firebase', async () => {
        rejectResetWith('auth/network-request-failed');
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(view.current.resetError).toMatch(/check your connection/i);
    });

    test('shows a generic failure message for an unknown error', async () => {
        rejectResetWith('auth/some-unknown-code');
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        expect(view.current.resetError).toMatch(/could not send the password reset email/i);
        // The raw Firebase text is never shown.
        expect(view.current.resetError).not.toContain('auth/some-unknown-code');
    });

    test('refuses an invalid address without calling Firebase', async () => {
        const view = renderHookValue();

        await act(async () => {
            const sent = await view.current.resetPassword('not-an-email');
            expect(sent).toBe(false);
        });

        expect(sendPasswordResetEmail).not.toHaveBeenCalled();
        expect(view.current.resetError).toMatch(/valid email address/i);
    });

    test('does not start a second Firebase request while one is in flight', async () => {
        const pending = deferred();
        sendPasswordResetEmail.mockImplementation(() => pending.promise);
        const view = renderHookValue();

        let first;
        await act(async () => {
            first = view.current.resetPassword('jane@example.com');
        });

        // The request is in flight, so the page can show its loading state.
        expect(view.current.resetSending).toBe(true);

        let second;
        await act(async () => {
            second = await view.current.resetPassword('jane@example.com');
        });

        expect(second).toBe(false);
        expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);

        await act(async () => {
            pending.resolve();
            await first;
        });

        // The guard is released, so a later request is possible again.
        expect(view.current.resetSending).toBe(false);
    });

    test('logs only the error code and never the email address', async () => {
        rejectResetWith('auth/invalid-api-key');
        const view = renderHookValue();

        await act(async () => {
            await view.current.resetPassword('jane@example.com');
        });

        const logged = JSON.stringify(consoleError.mock.calls);
        // The address that was typed is never written to the console.
        expect(logged).not.toContain('jane@example.com');
        // The raw error object is never logged either: only its code.
        const loggedObjects = consoleError.mock.calls.filter((args) =>
            args.some((arg) => arg && typeof arg === 'object')
        );
        expect(loggedObjects).toHaveLength(0);
    });
});

describe('useFirebase doctor verification', () => {
    test('fetches the verification status once when the role is Doctor', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));
        getDoctorApplicationStatus.mockResolvedValue({ verificationStatus: 'approved' });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.doctorVerificationStatus).toBe('approved'));
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(1);
        expect(view.current.doctorVerificationError).toBe('');
        expect(view.current.doctorVerificationLoading).toBe(false);
    });

    test('does not fetch verification for a non-Doctor role', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('User'));
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(getDoctorApplicationStatus).not.toHaveBeenCalled();
        expect(view.current.doctorVerificationStatus).toBeNull();
    });

    test('a verification failure sets a retryable error without signing out', async () => {
        const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));
        getDoctorApplicationStatus.mockRejectedValue({
            response: { status: 500, data: { error: 'server down' } },
        });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.doctorVerificationError).toBeTruthy());
        expect(view.current.doctorVerificationStatus).toBeNull();
        expect(view.current.doctorVerificationLoading).toBe(false);
        // The Firebase identity and backend session are preserved.
        expect(view.current.user.email).toBe('jane@example.com');
        expect(view.current.token).toBe('session-token');
        expect(typeof view.current.refreshDoctorVerification).toBe('function');
        consoleError.mockRestore();
    });

    test('the expected no-application 404 is fail-closed without an error', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));
        getDoctorApplicationStatus.mockRejectedValue({
            response: {
                status: 404,
                data: { error: 'No doctor application found for this account' },
            },
        });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        await waitFor(() => expect(view.current.doctorVerificationLoading).toBe(false));
        expect(view.current.doctorVerificationStatus).toBeNull();
        expect(view.current.doctorVerificationError).toBe('');
    });

    test('a stale verification response from a previous account is ignored', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));
        const verification = deferred();
        let verificationStarted;
        const started = new Promise((resolve) => {
            verificationStarted = resolve;
        });
        getDoctorApplicationStatus.mockImplementation(() => {
            verificationStarted();
            return verification.promise;
        });
        const view = renderHookValue();

        // The role-watching effect fires after the profile resolves, so the
        // verification request starts during this act() flush (not before it).
        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await started;
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(1);

        // The Firebase account changes before the verification resolves.
        mockFirebaseUser.uid = 'firebase-uid-2';
        mockFirebaseUser.email = 'other@example.com';

        await act(async () => {
            verification.resolve({ verificationStatus: 'approved' });
        });

        // The stale approved status must never be applied to the new account.
        expect(view.current.doctorVerificationStatus).toBeNull();
    });

    test('logout clears the doctor verification state', async () => {
        getCurrentUserProfile.mockResolvedValue(profileFor('Doctor'));
        getDoctorApplicationStatus.mockResolvedValue({ verificationStatus: 'approved' });
        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.doctorVerificationStatus).toBe('approved'));

        await act(async () => {
            await view.current.logout();
        });

        expect(view.current.doctorVerificationStatus).toBeNull();
        expect(view.current.doctorVerificationError).toBe('');
        expect(view.current.doctorVerificationLoading).toBe(false);
    });
});
