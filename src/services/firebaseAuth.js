import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import firebaseConfig from '../Pages/Authentication/Login/Firebase/firebase.config';

let firebaseApp = null;
let firebaseAuth = null;

/**
 * Single source of truth for the Firebase app + auth instances.
 * Initialising once at module scope guarantees that any consumer (including the
 * Axios request interceptor) can safely read `currentUser` without racing app setup.
 */
export const initializeFirebase = () => {
    if (!firebaseApp) {
        firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
    }
    if (!firebaseAuth) {
        firebaseAuth = getAuth(firebaseApp);
    }
    return firebaseApp;
};

export const getFirebaseAuth = () => {
    if (!firebaseAuth) {
        initializeFirebase();
    }
    return firebaseAuth;
};

/**
 * Returns a fresh Firebase ID token for the signed-in user.
 * Tokens are short lived, so we never cache them between requests.
 */
export const getFreshIdToken = async (forceRefresh = false) => {
    const auth = getFirebaseAuth();
    const currentUser = auth.currentUser;
    if (!currentUser) {
        return null;
    }
    try {
        return await currentUser.getIdToken(forceRefresh);
    } catch (error) {
        console.error('Unable to obtain a fresh Firebase ID token:', error);
        return null;
    }
};

// Eagerly initialise so `auth.currentUser` is populated for the Axios interceptor.
initializeFirebase();

export default initializeFirebase;
