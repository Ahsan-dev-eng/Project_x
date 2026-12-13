import { useCallback, useEffect, useRef, useState } from 'react';
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    sendEmailVerification,
    sendPasswordResetEmail,
    signInWithEmailAndPassword,
    updateProfile,
    signOut
} from "firebase/auth";
import api, {
    setSessionToken,
    clearSessionToken,
    getSessionToken,
    getAuthErrorCode,
    AUTH_ERROR_CODE,
    AUTH_ERROR_EVENT,
    SESSION_RENEWED_EVENT,
    resetRenewalGuard,
} from '../services/api';
import endpoints from '../services/endpoints';
import { getFirebaseAuth } from '../services/firebaseAuth';
import {
    getCurrentUserProfile,
    getDoctorApplicationStatus,
    isNoDoctorApplicationError,
    describeDoctorApplicationError,
} from '../services/doctorApplicationsService';

const auth = getFirebaseAuth();

/**
 * Turns a failed profile lookup into a message that is safe to show.
 *
 * The wording is deliberately neutral: the raw backend text (for example
 * "User not found") reads like a failed sign-in even though the Firebase
 * sign-in succeeded, and that is exactly the confusing message this project
 * reported. The original error is still logged for diagnostics.
 */
const describeProfileError = (error) => {
    const status = error?.response?.status;
    if (status === 404) {
        return 'Your MediMart profile could not be loaded. Please try again.';
    }
    if (status >= 500) {
        return 'Our servers are having trouble right now. Please try again shortly.';
    }
    if (error?.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error?.code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }
    return 'Your profile could not be loaded. Please try again.';
};

/**
 * Turns a failed authentication exchange into a message that is safe to show.
 */
const describeAuthError = (error) => {
    const status = error?.response?.status;
    if (status === 401) {
        return 'Your session could not be verified. Please sign in again.';
    }
    if (status >= 500) {
        return 'Our servers are having trouble right now. Please try again shortly.';
    }
    if (error?.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error?.code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }
    return error?.message || 'Authentication failed';
};

/**
 * The user-facing text for the authentication error codes the backend
 * returns.
 *
 * The backend text itself is never shown: it can carry internal detail, and
 * it never explains what the user can actually do next.
 */
const BACKEND_AUTH_ERROR_MESSAGES = {
    [AUTH_ERROR_CODE.ACCOUNT_EMAIL_UNVERIFIED]:
        'You need to verify your email address before you can sign in to this account. Check your inbox for the verification link, then try again.',
    [AUTH_ERROR_CODE.ACCOUNT_LINK_CONFLICT]:
        'This email address is already linked to a different MediMart account. Sign in with the account you originally registered, or contact support.',
    [AUTH_ERROR_CODE.TOKEN_MISSING]:
        'Your session could not be verified. Please sign in again.',
    [AUTH_ERROR_CODE.TOKEN_EXPIRED]:
        'Your session has expired. Please sign in again.',
    [AUTH_ERROR_CODE.TOKEN_INVALID]:
        'Your session is no longer valid. Please sign in again.',
    [AUTH_ERROR_CODE.TOKEN_REVOKED]:
        'Your session has been revoked. Please sign in again.',
    [AUTH_ERROR_CODE.EMAIL_TOKEN_MISMATCH]:
        'The sign-in details did not match the account. Please try again.',
    [AUTH_ERROR_CODE.SERVICE_UNAVAILABLE]:
        'Signing in is temporarily unavailable. Please try again shortly.',
    // The legacy alias resolves to the same message as the canonical code.
    [AUTH_ERROR_CODE.LEGACY_SERVICE_UNAVAILABLE]:
        'Signing in is temporarily unavailable. Please try again shortly.',
};

/**
 * Resolves the message for a backend authentication failure.
 *
 * @param {string} backendCode the explicit backend error code
 * @param {string} fallback the message to use when the code is unknown
 */
const describeBackendAuthError = (backendCode, fallback) =>
    (backendCode && BACKEND_AUTH_ERROR_MESSAGES[backendCode]) || fallback;

/* -------------------------------------------------------------------------
 * Password reset
 * ---------------------------------------------------------------------- */

/**
 * The message that is shown for EVERY accepted reset request.
 *
 * Firebase answers `auth/user-not-found` when the address has no account.
 * A different wording for that case would reveal whether an account exists,
 * so the very same text is used for both outcomes.
 */
const PASSWORD_RESET_GENERIC_MESSAGE =
    'If an account exists for that email address, a password reset link will be sent.';

/**
 * The Firebase errors that mean the project itself is not set up for
 * password reset (a missing API key, a wrong project, a blocked operation).
 */
const PASSWORD_RESET_CONFIGURATION_CODES = [
    'auth/invalid-api-key',
    'auth/api-key-not-valid.-please-pass-a-valid-api-key.',
    'auth/app-not-authorized',
    'auth/configuration-not-found',
    'auth/project-not-found',
    'auth/operation-not-allowed',
    'auth/internal-error',
];

/**
 * Turns a failed password reset request into a message that is safe to show.
 *
 * The raw Firebase text is never shown: it can carry internal detail, and for
 * `auth/user-not-found` it would reveal whether the address has an account.
 *
 * @param {object} error the failure raised by Firebase
 * @returns {string} the message the user may read
 */
const describePasswordResetError = (error) => {
    const code = error?.code || '';
    if (code === 'auth/invalid-email') {
        return 'Please enter a valid email address.';
    }
    if (code === 'auth/missing-email') {
        return 'Email address is required.';
    }
    if (code === 'auth/too-many-requests') {
        return 'Too many reset requests were sent. Please wait a moment before trying again.';
    }
    if (PASSWORD_RESET_CONFIGURATION_CODES.includes(code)) {
        return 'Password reset is temporarily unavailable. Please try again shortly.';
    }
    if (code === 'auth/network-request-failed' || code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }
    return 'We could not send the password reset email. Please try again.';
};

/**
 * Turns a failed sign-out into a message that is safe to show.
 *
 * Only the Firebase error CODE is used, so no account detail can leak into
 * the interface.
 *
 * @param {object} error the failure raised by Firebase
 * @returns {string} the message the user may read
 */
const describeLogoutError = (error) => {
    const code = error?.code || '';
    if (code === 'auth/network-request-failed' || code === 'ERR_NETWORK') {
        return 'You could not be signed out because the network is unavailable. Please try again.';
    }
    if (code === 'auth/too-many-requests') {
        return 'Too many sign-out attempts were sent. Please wait a moment and try again.';
    }
    if (code) {
        return `Logout failed: ${code.replace('auth/', '')}`;
    }
    return 'Logout failed. Please try again.';
};

const useFirebase = () => {
    const [user, setUser] = useState({});
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [authError, setAuthError] = useState('');
    /** The explicit backend error code behind `authError`, when there is one. */
    const [authErrorCode, setAuthErrorCode] = useState('');
    /** The outcome of the last "resend verification email" attempt. */
    const [verificationMessage, setVerificationMessage] = useState('');
    /** The outcome of the last "forgot password" request. */
    const [resetMessage, setResetMessage] = useState('');
    /** Set when a "forgot password" request failed. */
    const [resetError, setResetError] = useState('');
    /** True while a "forgot password" request is in flight. */
    const [resetSending, setResetSending] = useState(false);
    const [admin, setAdmin] = useState(false);
    /**
     * The database-backed profile of the signed-in account.
     *
     * Firebase stays the identity source, but the BACKEND database is the
     * authority for the application role, because that is where an approval
     * changes `usersInfo.role`. The role is never read from localStorage and
     * is never set from a client side action.
     */
    const [profile, setProfile] = useState(null);
    const [role, setRole] = useState('');
    const [profileLoaded, setProfileLoaded] = useState(false);
    /** Set when the profile could not be loaded. The lookup is retryable. */
    const [profileError, setProfileError] = useState('');
    /** True while a profile lookup is in flight. */
    const [profileLoading, setProfileLoading] = useState(false);
    const [doctorVerificationStatus, setDoctorVerificationStatus] = useState(null);
    const [doctorVerificationLoading, setDoctorVerificationLoading] = useState(false);
    const [doctorVerificationError, setDoctorVerificationError] = useState('');

    // The uid whose profile is currently held, so one authentication
    // transition never triggers more than one `/users/me` request.
    const profileLoadedFor = useRef(null);
    // The in-flight profile request, so concurrent callers share it.
    const profileRequest = useRef(null);
    // The uid whose doctor verification status is currently held.
    const doctorVerificationLoadedFor = useRef(null);
    // The in-flight doctor verification request, so concurrent callers share it.
    const doctorVerificationRequest = useRef(null);
    // The in-flight password reset request, so a duplicate submission cannot
    // produce a second Firebase request.
    const resetInFlight = useRef(false);
    // The in-flight backend session exchange, so a sign-in and the auth
    // listener never produce two `POST /login` calls for the same attempt.
    const loginExchange = useRef(null);
    // The in-flight sign-out, so a double click joins the running sign-out
    // instead of starting a second one.
    const logoutInFlight = useRef(null);
    // The Firebase account the current backend session belongs to.
    const sessionForUid = useRef(null);
    // Incremented whenever the session ends, so an async operation that
    // belongs to the old session can never write into the new one.
    const authEpoch = useRef(0);
    // The number of authentication operations that are still running.
    const pendingOps = useRef(0);
    /**
     * True while a new account is being registered.
     *
     * The auth listener must not start a backend session while the account is
     * still being created, otherwise `POST /login` and `POST /users` would
     * race and the login could arrive before the account exists.
     */
    const registrationInFlight = useRef(false);
    // Mirrors `admin` so the callbacks never read a stale value.
    const adminRef = useRef(false);

    const updateAdmin = useCallback((value) => {
        const next = Boolean(value);
        adminRef.current = next;
        setAdmin(next);
    }, []);

    /**
     * Marks the start of an authentication operation, so the UI keeps
     * showing the loading state until every operation has settled.
     */
    const beginOp = useCallback(() => {
        pendingOps.current += 1;
        setIsLoading(true);
    }, []);

    /**
     * Marks the end of an authentication operation.
     */
    const endOp = useCallback(() => {
        pendingOps.current = Math.max(0, pendingOps.current - 1);
        if (pendingOps.current === 0) {
            setIsLoading(false);
        }
    }, []);

    /**
     * Drops the database-backed profile and the role.
     *
     * An unknown role is never trusted, so it is cleared here instead of
     * keeping a value that could grant access.
     */
    const clearProfileState = useCallback(() => {
        setProfile(null);
        setRole('');
        updateAdmin(false);
        setProfileLoaded(false);
        setProfileError('');
        setProfileLoading(false);
        profileLoadedFor.current = null;
        // Clear doctor verification state for the previous account.
        setDoctorVerificationStatus(null);
        setDoctorVerificationError('');
        setDoctorVerificationLoading(false);
        doctorVerificationLoadedFor.current = null;
        doctorVerificationRequest.current = null;
    }, [updateAdmin]);

    /**
     * Clears EVERYTHING, including the Firebase identity.
     *
     * Only a genuine Firebase sign-out may call this.
     */
    const clearSession = useCallback((message = '') => {
        clearSessionToken();
        setToken(null);
        setUser({});
        clearProfileState();
        sessionForUid.current = null;
        // The error code and the verification notice are deliberately NOT
        // cleared here: a session can end while a failure is being reported,
        // and the user still needs to read why the sign-in failed.
        if (message) setAuthError(message);
    }, [clearProfileState]);

    /**
     * Invalidates the BACKEND session only.
     *
     * The Firebase identity survives, so an API failure never signs the user
     * out and a retry stays possible. The role and the profile are dropped,
     * because they can no longer be trusted.
     */
    const invalidateBackendSession = useCallback((message = '') => {
        clearSessionToken();
        setToken(null);
        setProfile(null);
        setRole('');
        updateAdmin(false);
        // The lookup is finished (it failed), so a route guard decides
        // instead of waiting for a profile that will never arrive.
        setProfileLoaded(true);
        setProfileError(message || 'Your session has expired. Please sign in again.');
        setProfileLoading(false);
        profileLoadedFor.current = null;
        sessionForUid.current = null;
        if (message) setAuthError(message);
    }, [updateAdmin]);

    /**
     * Exchanges a Firebase ID token for a backend session token.
     *
     * SINGLE FLIGHT: concurrent callers share one in-flight exchange, so the
     * sign-in flow and the auth listener can never produce two `POST /login`
     * calls for the same attempt.
     */
    const exchangeBackendSession = useCallback(async (firebaseUser) => {
        if (loginExchange.current) return loginExchange.current;

        const epoch = authEpoch.current;
        const operation = (async () => {
            const firebaseToken = await firebaseUser.getIdToken();
            let response;
            try {
                response = await api.post(
                    endpoints.login,
                    { email: firebaseUser.email, firebaseToken },
                    { skipAuth: true }
                );
            } catch (error) {
                const message = error.response?.data?.error || 'Failed to authenticate with backend';
                console.error('Error logging into backend:', message);
                // The explicit backend code travels with the failure, so the
                // UI can react to it (for example ACCOUNT_EMAIL_UNVERIFIED).
                const failure = new Error(message);
                failure.backendCode = getAuthErrorCode(error);
                failure.backendStatus = error.response?.status || 0;
                throw failure;
            }
            const { token: sessionToken, admin: isAdmin } = response.data || {};
            if (!sessionToken) {
                throw new Error('The backend did not return a session token');
            }
            // The session may have ended while the exchange was running, in
            // which case the new token must not be installed.
            if (epoch !== authEpoch.current) {
                return { sessionToken: null, admin: false, stale: true };
            }
            setSessionToken(sessionToken);
            resetRenewalGuard();
            return { sessionToken, admin: Boolean(isAdmin), stale: false };
        })();

        loginExchange.current = operation;
        const settle = () => {
            if (loginExchange.current === operation) loginExchange.current = null;
        };
        operation.then(settle, settle);
        return operation;
    }, []);

    /**
     * Makes sure a backend session exists for the given Firebase account.
     *
     * The session is exchanged once per Firebase account. It is NOT skipped
     * merely because a token happens to exist: that token may be expired, and
     * an expired token is renewed by the API layer, which keeps the account
     * registered here.
     */
    const ensureBackendSession = useCallback(async (firebaseUser) => {
        const uid = firebaseUser.uid;
        if (sessionForUid.current === uid) {
            return { sessionToken: getSessionToken(), admin: adminRef.current, stale: false };
        }
        const { sessionToken, admin: isAdmin, stale } = await exchangeBackendSession(firebaseUser);
        if (stale) return { sessionToken: null, admin: false, stale: true };
        sessionForUid.current = uid;
        return { sessionToken, admin: isAdmin, stale: false };
    }, [exchangeBackendSession]);

    /**
     * Reloads the database-backed profile of the signed-in account.
     *
     * The role always comes from the backend, so an approval or a suspension
     * is observed as soon as the profile is refreshed. A temporary failure is
     * NOT treated as a reason to sign the user out: the Firebase identity
     * stays, the unknown role is dropped, and the failure stays retryable.
     *
     * @returns {Promise<object|null>} the profile, or null when it failed
     */
    const refreshProfile = useCallback(async () => {
        // A request that is already running is shared, so one authentication
        // transition never produces two `/users/me` calls.
        if (profileRequest.current) return profileRequest.current;

        const currentUser = auth.currentUser;
        const uid = currentUser?.uid || currentUser?.email || null;
        const epoch = authEpoch.current;

        const request = (async () => {
            setProfileLoading(true);
            setProfileError('');
            try {
                const result = await getCurrentUserProfile();
                const activeUid = auth.currentUser?.uid || auth.currentUser?.email || null;
                // A response that belongs to a different account, or to a
                // session that has since ended, is discarded.
                if (epoch !== authEpoch.current || (uid && activeUid !== uid)) {
                    return null;
                }
                setProfile(result);
                setRole(result?.role || '');
                // The backend is the only authority for the admin flag too.
                updateAdmin(result?.role === 'Admin');
                setProfileLoaded(true);
                setProfileError('');
                profileLoadedFor.current = uid;
                return result;
            } catch (error) {
                if (epoch !== authEpoch.current) return null;
                // A temporary failure must not sign a valid user out.
                console.error('Error refreshing the user profile:', error);
                // The Firebase identity is NOT touched. Only the role is
                // dropped, because an unknown role must never grant access.
                setProfile(null);
                setRole('');
                updateAdmin(false);
                // The lookup has finished, so the role is known to be
                // unavailable. Marking it as loaded stops the Doctor route from
                // waiting for a profile that will never arrive; it denies the
                // access instead of spinning forever.
                setProfileLoaded(true);
                const backendCode = getAuthErrorCode(error);
                setAuthErrorCode(backendCode);
                // A profile that cannot be loaded because the email address is
                // unverified gets the same explanation as a refused sign-in.
                setProfileError(
                    backendCode === AUTH_ERROR_CODE.ACCOUNT_EMAIL_UNVERIFIED
                        ? BACKEND_AUTH_ERROR_MESSAGES[AUTH_ERROR_CODE.ACCOUNT_EMAIL_UNVERIFIED]
                        : describeProfileError(error)
                );
                return null;
            } finally {
                setProfileLoading(false);
            }
        })();

        profileRequest.current = request;
        const settle = () => {
            if (profileRequest.current === request) profileRequest.current = null;
        };
        request.then(settle, settle);
        return request;
    }, [updateAdmin]);

    /**
     * Loads the profile once per signed-in account.
     *
     * It is called when the authentication transition completes. The uid check
     * keeps a repeated auth event from producing a second request.
     */
    const ensureProfile = useCallback(async () => {
        const currentUid = auth.currentUser?.uid || auth.currentUser?.email;
        if (currentUid && profileLoadedFor.current === currentUid) return null;
        return refreshProfile();
    }, [refreshProfile]);

    /**
     * Fetches the authenticated account's doctor verification status.
     *
     * Only called when the backend role is `Doctor`. Single-flight per
     * account, with uid/epoch guards so a stale response from a previous
     * account can never overwrite the current account's state.
     *
     * @returns {Promise<object|null>} the status payload, or null
     */
    const refreshDoctorVerification = useCallback(async () => {
        const currentUser = auth.currentUser;
        const uid = currentUser?.uid || currentUser?.email || null;
        if (!uid) return null;

        // Single flight: concurrent callers share one in-flight request.
        if (doctorVerificationRequest.current) return doctorVerificationRequest.current;

        const epoch = authEpoch.current;

        const request = (async () => {
            setDoctorVerificationLoading(true);
            setDoctorVerificationError('');
            try {
                const result = await getDoctorApplicationStatus();
                const activeUid = auth.currentUser?.uid || auth.currentUser?.email || null;
                // Discard responses from a different account or session.
                if (epoch !== authEpoch.current || (uid && activeUid !== uid)) {
                    return null;
                }
                setDoctorVerificationStatus(result?.verificationStatus || null);
                setDoctorVerificationError('');
                doctorVerificationLoadedFor.current = uid;
                return result;
            } catch (error) {
                if (epoch !== authEpoch.current) return null;
                // The expected "no application" 404 means the account is
                // not an applicant: fail-closed with no error UI.
                if (isNoDoctorApplicationError(error)) {
                    setDoctorVerificationStatus(null);
                    setDoctorVerificationError('');
                    doctorVerificationLoadedFor.current = uid;
                    return null;
                }
                console.error('Error refreshing doctor verification status:', error);
                setDoctorVerificationStatus(null);
                setDoctorVerificationError(
                    describeDoctorApplicationError(
                        error,
                        'We could not confirm your doctor verification status.'
                    )
                );
                return null;
            } finally {
                setDoctorVerificationLoading(false);
            }
        })();

        doctorVerificationRequest.current = request;
        const settle = () => {
            if (doctorVerificationRequest.current === request) doctorVerificationRequest.current = null;
        };
        request.then(settle, settle);
        return request;
    }, []);

    /**
     * When the backend role resolves to `Doctor`, fetch the verification
     * status. For any other role, clear verification state so an unapproved
     * doctor (including suspended) never sees doctor-only navigation or
     * access.
     */
    useEffect(() => {
        if (role === 'Doctor') {
            const currentUser = auth.currentUser;
            const uid = currentUser?.uid || currentUser?.email || null;
            // Avoid a duplicate fetch when already checked for this account.
            if (uid && doctorVerificationLoadedFor.current === uid) return;
            refreshDoctorVerification();
        } else {
            setDoctorVerificationStatus(null);
            setDoctorVerificationError('');
            setDoctorVerificationLoading(false);
            doctorVerificationLoadedFor.current = null;
        }
    }, [role, refreshDoctorVerification]);

    /**
     * Restores (or continues) a backend session for a Firebase account.
     *
     * The Firebase identity is kept even when the backend is temporarily
     * unavailable, because Firebase is the identity source.
     */
    const authenticateFirebaseUser = useCallback(async (firebaseUser) => {
        const epoch = authEpoch.current;
        const newUid = firebaseUser.uid;
        // If the Firebase account changed, synchronously invalidate the
        // previous account's profile and verification state before starting
        // any async requests for the new account. Firebase does not always
        // emit `null` between two authenticated accounts.
        if (sessionForUid.current && sessionForUid.current !== newUid) {
            clearProfileState();
            sessionForUid.current = null;
        }
        // The Firebase identity is valid as soon as Firebase reports it.
        setUser({ email: firebaseUser.email, displayName: firebaseUser.displayName });

        // While a new account is being registered, the backend exchange waits
        // for the registration flow: the MediMart account must exist before
        // it can be signed in to. The registration flow performs the exchange
        // itself, so no duplicate `POST /login` is produced.
        if (registrationInFlight.current) return;

        try {
            const { sessionToken, admin: isAdmin, stale } = await ensureBackendSession(firebaseUser);
            if (stale || epoch !== authEpoch.current) return;
            setToken(sessionToken);
            updateAdmin(isAdmin);
            setAuthError('');
            // The database-backed profile is read once the session exists,
            // so the role always comes from the backend.
            await ensureProfile();
        } catch (error) {
            if (epoch !== authEpoch.current) return;
            // A temporary backend failure must NOT erase the Firebase session.
            console.error('Error during auth state change:', error);
            setAuthError(describeAuthError(error));
        }
    }, [ensureBackendSession, ensureProfile, updateAdmin]);

    /**
     * Signs a user in and takes them to the page they originally asked for.
     */
    const loginUser = async (email, password, location, navigate) => {
        beginOp();
        setAuthError('');
        setAuthErrorCode('');
        setVerificationMessage('');
        try {
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                throw new Error('Invalid email format');
            }
            if (!password) {
                throw new Error('Password is required');
            }
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const firebaseUser = userCredential.user;
            const epoch = authEpoch.current;

            // The Firebase identity is valid immediately.
            setUser(firebaseUser);

            const { sessionToken, admin: isAdmin, stale } = await ensureBackendSession(firebaseUser);
            if (stale || epoch !== authEpoch.current) return;
            setToken(sessionToken);
            updateAdmin(isAdmin);
            setAuthError('');

            // The profile (and therefore the role) is loaded BEFORE the
            // destination is entered, so a route guard never sees an
            // unknown role.
            await ensureProfile();
            if (epoch !== authEpoch.current) return;

            const destination = location?.state?.from || '/';
            if (typeof navigate === 'function') {
                navigate(destination);
            }
        } catch (error) {
            // A Firebase failure carries an `auth/...` code; a backend failure
            // carries the explicit code the backend sent.
            const backendCode = error.backendCode || '';
            const fallback = error.code
                ? `Login failed: ${error.code.replace('auth/', '')}`
                : error.message;
            setAuthErrorCode(backendCode);
            setAuthError(describeBackendAuthError(backendCode, fallback));
            console.error('Login error:', error);
        } finally {
            endOp();
        }
    };

    /**
     * Creates a Firebase account and the matching backend profile.
     */
    const registerUser = async (email, password, name) => {
        beginOp();
        setAuthError('');
        setAuthErrorCode('');
        setVerificationMessage('');
        // The MediMart account does not exist yet, so the auth listener must
        // not try to sign in before `POST /users` has created it.
        registrationInFlight.current = true;
        let firebaseAccountCreated = false;
        try {
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                throw new Error('Invalid email format');
            }
            if (!password || password.length < 6) {
                throw new Error('Password must be at least 6 characters');
            }
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            const firebaseUser = userCredential.user;
            firebaseAccountCreated = true;
            await updateProfile(auth.currentUser, { displayName: name });

            // The MediMart account is created WITH the Firebase ID token, so
            // the backend can link it to the Firebase UID straight away.
            await storeUser(firebaseUser, name, email);

            const epoch = authEpoch.current;
            setUser({ email: firebaseUser.email, displayName: name });

            // The account exists now, so the backend session can be started.
            const { sessionToken, admin: isAdmin, stale } = await ensureBackendSession(firebaseUser);
            if (stale || epoch !== authEpoch.current) return true;
            setToken(sessionToken);
            updateAdmin(isAdmin);
            await ensureProfile();
            return true;
        } catch (error) {
            const backendCode = error.backendCode || '';
            const fallback = error.code
                ? `Registration failed: ${error.code.replace('auth/', '')}`
                : error.message;
            // The Firebase account exists but the MediMart account does not,
            // so the half-finished session is closed instead of leaving the
            // app in a state that can never load a profile.
            if (firebaseAccountCreated) {
                try {
                    await signOut(auth);
                } catch (signOutError) {
                    console.error('Error cleaning up after a failed registration:', signOutError);
                }
            }
            setAuthErrorCode(backendCode);
            setAuthError(describeBackendAuthError(backendCode, fallback));
            console.error('Registration error:', error);
            return false;
        } finally {
            registrationInFlight.current = false;
            endOp();
        }
    };

    /**
     * Creates the MediMart account for a freshly registered Firebase user.
     *
     * The Firebase ID token is taken from the AUTHENTICATED Firebase user, so
     * the backend can link the new account to the Firebase UID straight away.
     * The token is never read from a form field or from storage, and it is
     * never written to a log or to an error message.
     *
     * @param {object} firebaseUser the authenticated Firebase user
     * @param {string} displayName the name the user typed
     * @param {string} registrationEmail the email the user registered with
     */
    const storeUser = async (firebaseUser, displayName, registrationEmail) => {
        // The token must belong to the account that is being registered.
        if (registrationEmail && firebaseUser?.email &&
            firebaseUser.email.toLowerCase() !== registrationEmail.toLowerCase()) {
            throw new Error('The signed-in account does not match the registration email address');
        }

        const firebaseToken = await firebaseUser.getIdToken();
        if (!firebaseToken) {
            throw new Error('A secure sign-in token could not be created. Please try again.');
        }

        const userData = {
            email: firebaseUser.email,
            name: displayName,
            role: 'User',
            firebaseToken,
        };
        try {
            const response = await api.post(endpoints.users, userData, { skipAuth: true });
            console.log(`User stored successfully: ${firebaseUser.email}, ID: ${response.data.insertedId}`);
            return response.data;
        } catch (error) {
            const message = error.response?.data?.error || 'Failed to store user';
            console.error('Error storing user:', message);
            const failure = new Error(message);
            failure.backendCode = getAuthErrorCode(error);
            failure.backendStatus = error.response?.status || 0;
            throw failure;
        }
    };

    useEffect(() => {
        let isActive = true;

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (!isActive) return;
            beginOp();
            try {
                if (firebaseUser) {
                    await authenticateFirebaseUser(firebaseUser);
                } else {
                    // Firebase genuinely reports a sign-out, so the whole
                    // application session is cleared.
                    authEpoch.current += 1;
                    sessionForUid.current = null;
                    clearSession();
                }
            } finally {
                if (isActive) endOp();
            }
        });

        /**
         * A request could not be authorised.
         *
         * The Firebase identity is NEVER dropped here. Only the backend
         * session, the role and the profile are invalidated, and only when the
         * backend session really cannot be restored.
         */
        const handleAuthError = (event) => {
            if (!isActive) return;
            const detail = event?.detail || {};
            if (detail.sessionInvalidated) {
                invalidateBackendSession(detail.message || 'Your session has expired. Please sign in again.');
            } else if (detail.message) {
                setAuthError(detail.message);
            }
        };

        /**
         * The backend session was renewed, so the React state follows it.
         */
        const handleSessionRenewed = (event) => {
            if (!isActive) return;
            const detail = event?.detail || {};
            if (!detail.token) return;
            setToken(detail.token);
            // The renewed session still belongs to the same Firebase account.
            sessionForUid.current = auth.currentUser?.uid || auth.currentUser?.email || null;
            setAuthError('');
            // The role is re-read from the backend, because the profile is the
            // only authority for it.
            refreshProfile();
        };

        window.addEventListener(AUTH_ERROR_EVENT, handleAuthError);
        window.addEventListener(SESSION_RENEWED_EVENT, handleSessionRenewed);

        return () => {
            isActive = false;
            unsubscribe();
            window.removeEventListener(AUTH_ERROR_EVENT, handleAuthError);
            window.removeEventListener(SESSION_RENEWED_EVENT, handleSessionRenewed);
        };
    }, [authenticateFirebaseUser, clearSession, invalidateBackendSession, beginOp, endOp, refreshProfile]);

    /**
     * Sends a fresh Firebase email verification message.
     *
     * This is the smallest possible remedy for the backend's
     * `ACCOUNT_EMAIL_UNVERIFIED` answer: it never creates an account, never
     * changes the Firebase UID and never touches the backend.
     *
     * @returns {Promise<boolean>} true when a verification email was sent
     */
    const resendVerificationEmail = async () => {
        setVerificationMessage('');
        try {
            const currentUser = auth.currentUser;
            if (!currentUser) {
                setVerificationMessage('Sign in first, then request a new verification email.');
                return false;
            }
            if (currentUser.emailVerified) {
                setVerificationMessage('Your email address is already verified. Please sign in again.');
                return false;
            }
            await sendEmailVerification(currentUser);
            setVerificationMessage(`A new verification email has been sent to ${currentUser.email}.`);
            return true;
        } catch (error) {
            const message = error?.code === 'auth/too-many-requests'
                ? 'Too many verification emails were requested. Please wait a moment and try again.'
                : 'The verification email could not be sent. Please try again.';
            setVerificationMessage(message);
            return false;
        }
    };

    /**
     * Sends a Firebase password reset email.
     *
     * This is a FIREBASE-ONLY operation: it never calls the backend, never
     * starts a backend session exchange and never refreshes a token. The
     * global authentication loading state is deliberately left alone, so a
     * reset request can never disturb a sign-in that is running at the same
     * time.
     *
     * The outcome never reveals whether the address has an account: a
     * `auth/user-not-found` answer is reported with the very same generic
     * message as an accepted request.
     *
     * @param {string} email the address the reset link should be sent to
     * @returns {Promise<boolean>} true when Firebase accepted the request
     */
    const resetPassword = async (email) => {
        // A duplicate submission must never produce a second request.
        if (resetInFlight.current) return false;

        setResetMessage('');
        setResetError('');

        const address = typeof email === 'string' ? email.trim() : '';
        if (!address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
            setResetError('Please enter a valid email address.');
            return false;
        }

        resetInFlight.current = true;
        setResetSending(true);
        try {
            await sendPasswordResetEmail(auth, address);
            setResetMessage(PASSWORD_RESET_GENERIC_MESSAGE);
            return true;
        } catch (error) {
            // The very same message is used for a missing account, so the
            // response never tells the visitor whether the address is known.
            if (error?.code === 'auth/user-not-found') {
                setResetMessage(PASSWORD_RESET_GENERIC_MESSAGE);
                return true;
            }
            setResetError(describePasswordResetError(error));
            // Only the error CODE is logged: the raw error object can carry
            // the email address that was typed.
            console.error('Password reset request failed:', error?.code || 'unknown');
            return false;
        } finally {
            resetInFlight.current = false;
            setResetSending(false);
        }
    };

    /**
     * Signs the user out.
     *
     * Any in-flight authentication or profile work belongs to the session that
     * is ending, so it is invalidated BEFORE the sign-out starts. A late
     * response can therefore never restore the old session.
     *
     * The outcome is explicit, so a caller never redirects to the login page
     * as though the account had really been signed out:
     *
     *  - `{ success: true }` — Firebase really signed the account out and the
     *    whole local session state has been cleared;
     *  - `{ success: false, error }` — the sign-out FAILED. Firebase still
     *    considers the account signed in, so the local state is deliberately
     *    KEPT (it must never claim an unauthenticated account that is still
     *    authenticated) and the failure is reported instead.
     *
     * A second call while a sign-out is running joins the running one, so a
     * double click can never produce two sign-out requests.
     *
     * @returns {Promise<{ success: boolean, error?: string }>} the outcome
     */
    const logout = async () => {
        if (logoutInFlight.current) return logoutInFlight.current;

        const operation = (async () => {
            authEpoch.current += 1;
            sessionForUid.current = null;
            profileLoadedFor.current = null;
            profileRequest.current = null;
            loginExchange.current = null;

            beginOp();
            setAuthError('');
            setAuthErrorCode('');
            setVerificationMessage('');
            try {
                await signOut(auth);

                // The account is really signed out, so the whole local session
                // goes with it: the backend token, the Firebase identity, the
                // profile and the role.
                clearSessionToken();
                setToken(null);
                setUser({});
                clearProfileState();
                return { success: true };
            } catch (error) {
                // The sign-out failed, so Firebase STILL considers the account
                // signed in. The local state must keep describing that
                // reality: it is never cleared, and the failure is reported
                // instead of a successful sign-out.
                const errorMessage = describeLogoutError(error);
                setAuthError(errorMessage);
                console.error('Logout error:', error);
                return { success: false, error: errorMessage };
            } finally {
                endOp();
            }
        })();

        logoutInFlight.current = operation;
        const settle = () => {
            if (logoutInFlight.current === operation) logoutInFlight.current = null;
        };
        operation.then(settle, settle);
        return operation;
    };

    return {
        registerUser,
        loginUser,
        logout,
        user,
        token,
        admin,
        isLoading,
        authError,
        // The explicit backend error code behind `authError`, when there is
        // one (for example ACCOUNT_EMAIL_UNVERIFIED).
        authErrorCode,
        // The outcome of the last "resend verification email" attempt.
        verificationMessage,
        // Sends a new Firebase email verification message.
        resendVerificationEmail,
        // The outcome of the last "forgot password" request.
        resetMessage,
        resetError,
        // True while a "forgot password" request is in flight.
        resetSending,
        // Sends a Firebase password reset email.
        resetPassword,
        // The database-backed profile and its role, plus the refresh method
        // that re-reads them from the backend.
        profile,
        role,
        profileLoaded,
        profileError,
        profileLoading,
        refreshProfile,
        // A named alias so a failed profile lookup has an obvious retry.
        retryProfile: refreshProfile,
        // Doctor verification state (role `Doctor` only).
        doctorVerificationStatus,
        doctorVerificationLoading,
        doctorVerificationError,
        refreshDoctorVerification,
    };
};

export default useFirebase;


