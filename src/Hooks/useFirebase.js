import { useCallback, useEffect, useState } from 'react';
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

const auth = getFirebaseAuth();

const useFirebase = () => {
    const [user, setUser] = useState({});
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [authError, setAuthError] = useState('');
    const [admin, setAdmin] = useState(false);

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
    }, [loginToBackend]);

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
    };
};

export default useFirebase;