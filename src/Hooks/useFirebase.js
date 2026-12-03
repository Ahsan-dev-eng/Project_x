import { useCallback, useEffect, useRef, useState } from 'react';
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
    signInWithEmailAndPassword,
    updateProfile,
    signOut
} from "firebase/auth";
import api, { setSessionToken, clearSessionToken, AUTH_ERROR_EVENT } from '../services/api';
import endpoints from '../services/endpoints';
import { getFirebaseAuth } from '../services/firebaseAuth';
import { getCurrentUserProfile } from '../services/doctorApplicationsService';

const auth = getFirebaseAuth();

const useFirebase = () => {
    const [user, setUser] = useState({});
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [authError, setAuthError] = useState('');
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

    // The uid whose profile is currently held, so one authentication
    // transition never triggers more than one `/users/me` request.
    const profileLoadedFor = useRef(null);
    // The in-flight profile request, so concurrent callers share it.
    const profileRequest = useRef(null);

    const registerUser = async (email, password, name) => {
        setIsLoading(true);
        setAuthError('');
        try {
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                throw new Error('Invalid email format');
            }
            if (!password || password.length < 6) {
                throw new Error('Password must be at least 6 characters');
            }
            const userCredential = await createUserWithEmailAndPassword(auth, email, password);
            await updateProfile(auth.currentUser, { displayName: name });
            await storeUser(email, name);
            const firebaseToken = await userCredential.user.getIdToken();
            await loginToBackend(email, firebaseToken);
            setUser({ email: userCredential.user.email, displayName: name });
            return true;
        } catch (error) {
            const errorMessage = error.code ? `Registration failed: ${error.code.replace('auth/', '')}` : error.message;
            setAuthError(errorMessage);
            console.error('Registration error:', error);
            return false;
        } finally {
            setIsLoading(false);
        }
    };

    const loginUser = async (email, password, location, navigate) => {
        setIsLoading(true);
        setAuthError('');
        try {
            if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
                throw new Error('Invalid email format');
            }
            if (!password) {
                throw new Error('Password is required');
            }
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const firebaseToken = await userCredential.user.getIdToken();
            await loginToBackend(email, firebaseToken);
            setUser(userCredential.user);
            const destination = location?.state?.from || '/';
            navigate(destination);
        } catch (error) {
            const errorMessage = error.code ? `Login failed: ${error.code.replace('auth/', '')}` : error.message;
            setAuthError(errorMessage);
            console.error('Login error:', error);
        } finally {
            setIsLoading(false);
        }
    };

    /**
     * Reloads the database-backed profile of the signed-in account.
     *
     * The role always comes from the backend, so an approval or a suspension
     * is observed as soon as the profile is refreshed. A temporary failure is
     * NOT treated as a reason to sign the user out: the previous role is kept
     * and the error is only logged.
     *
     * @returns {Promise<object|null>} the profile, or null when it failed
     */
    const refreshProfile = useCallback(async () => {
        // A request that is already running is shared, so one authentication
        // transition never produces two `/users/me` calls.
        if (profileRequest.current) return profileRequest.current;

        const request = (async () => {
            try {
                const result = await getCurrentUserProfile();
                setProfile(result);
                setRole(result?.role || '');
                // The backend is the only authority for the admin flag too.
                setAdmin(result?.role === 'Admin');
                setProfileLoaded(true);
                profileLoadedFor.current = auth.currentUser?.uid || auth.currentUser?.email || 'unknown';
                return result;
            } catch (error) {
                // A temporary failure must not sign a valid user out.
                console.error('Error refreshing the user profile:', error);
                // The lookup has finished, so the role is known to be
                // unavailable. Marking it as loaded stops the Doctor route from
                // waiting for a profile that will never arrive; it denies the
                // access instead of spinning forever.
                setProfileLoaded(true);
                return null;
            } finally {
                profileRequest.current = null;
            }
        })();

        profileRequest.current = request;
        return request;
    }, []);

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

    const loginToBackend = useCallback(async (email, firebaseToken) => {
        try {
            const response = await api.post(endpoints.login, { email, firebaseToken }, { skipAuth: true });
            const { token: sessionToken, admin: isAdmin } = response.data;
            // The backend session token is kept in memory only (never localStorage).
            setSessionToken(sessionToken);
            setToken(sessionToken);
            setAdmin(Boolean(isAdmin));
        } catch (error) {
            console.error('Error logging into backend:', error.response?.data?.error || error.message);
            throw new Error(error.response?.data?.error || 'Failed to authenticate with backend');
        }
    }, []);

    const storeUser = async (email, displayName) => {
        const userData = { email, name: displayName, role: 'User' };
        try {
            const response = await api.post(endpoints.users, userData, { skipAuth: true });
            console.log(`User stored successfully: ${email}, ID: ${response.data.insertedId}`);
            return response.data;
        } catch (error) {
            console.error('Error storing user:', error.response?.data?.error || error.message);
            throw new Error(error.response?.data?.error || 'Failed to store user');
        }
    };

    useEffect(() => {
        let isActive = true;

        const clearSession = (message = '') => {
            clearSessionToken();
            setToken(null);
            setUser({});
            setAdmin(false);
            // The profile belongs to the session that just ended.
            setProfile(null);
            setRole('');
            setProfileLoaded(false);
            profileLoadedFor.current = null;
            if (message) setAuthError(message);
        };

        const authenticateFirebaseUser = async (firebaseUser) => {
            try {
                // A fresh ID token is always fetched; nothing is read from localStorage.
                const firebaseToken = await firebaseUser.getIdToken();
                await loginToBackend(firebaseUser.email, firebaseToken);
                if (!isActive) return;
                setUser({ email: firebaseUser.email, displayName: firebaseUser.displayName });
                setAuthError('');
                // The database-backed profile is read once the session exists,
                // so the role always comes from the backend.
                await ensureProfile();
            } catch (error) {
                console.error('Error during auth state change:', error);
                if (isActive) {
                    clearSession(error.message || 'Authentication failed');
                }
            }
        };

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (!isActive) return;

            if (firebaseUser) {
                await authenticateFirebaseUser(firebaseUser);
            } else {
                clearSession();
            }

            if (isActive) setIsLoading(false);
        });

        // Any API call rejected with 401 ends the session and prompts a re-login.
        const handleAuthError = (event) => {
            if (!isActive) return;
            clearSession(event?.detail?.message || 'Your session has expired. Please sign in again.');
        };

        window.addEventListener(AUTH_ERROR_EVENT, handleAuthError);

        return () => {
            isActive = false;
            unsubscribe();
            window.removeEventListener(AUTH_ERROR_EVENT, handleAuthError);
        };
    }, [loginToBackend, ensureProfile]);

    const logout = async () => {
        setIsLoading(true);
        setAuthError('');
        try {
            await signOut(auth);
            clearSessionToken();
            setUser({});
            setAdmin(false);
            setToken(null);
            setAuthError('');
        } catch (error) {
            const errorMessage = error.code ? `Logout failed: ${error.code.replace('auth/', '')}` : error.message;
            setAuthError(errorMessage);
            console.error('Logout error:', error);
        } finally {
            setIsLoading(false);
        }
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
        // The database-backed profile and its role, plus the refresh method
        // that re-reads them from the backend.
        profile,
        role,
        profileLoaded,
        refreshProfile,
    };
};

export default useFirebase;