// Firebase app/auth initialisation now lives in src/services/firebaseAuth.js so that
// the Axios interceptor and the auth hook share a single instance. This module is kept
// as the public entry point used by existing imports.
import initializeFirebase, {
    getFirebaseAuth,
    getFreshIdToken,
} from '../../../../services/firebaseAuth';

export { getFirebaseAuth, getFreshIdToken };
export default initializeFirebase;
