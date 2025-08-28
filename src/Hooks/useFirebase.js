import { useEffect, useState } from 'react';
import initializeFirebase from '../Pages/Authentication/Login/Firebase/firebase.init';
import { 
    getAuth, 
    createUserWithEmailAndPassword, 
    onAuthStateChanged, 
    signInWithEmailAndPassword, 
    updateProfile, 
    signOut 
} from "firebase/auth";
import axios from 'axios';

initializeFirebase();

const useFirebase = () => {
    const [user, setUser] = useState({});
    const [token, setToken] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [authError, setAuthError] = useState('');
    const [admin, setAdmin] = useState(false);
    const auth = getAuth();

    const registerUser = async (email, password, navigate, name) => {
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
            setUser({ ...userCredential.user, displayName: name });
            navigate('/');
        } catch (error) {
            const errorMessage = error.code ? `Registration failed: ${error.code.replace('auth/', '')}` : error.message;
            setAuthError(errorMessage);
            console.error('Registration error:', error);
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

    const loginToBackend = async (email, firebaseToken) => {
        try {
            const response = await axios.post('http://localhost:3001/login', { email, firebaseToken });
            const { token, admin } = response.data;
            localStorage.setItem('token', token);
            setToken(token);
            setAdmin(admin);
        } catch (error) {
            console.error('Error logging into backend:', error.response?.data?.error || error.message);
            throw new Error(error.response?.data?.error || 'Failed to authenticate with backend');
        }
    };

    const storeUser = async (email, displayName) => {
        const userData = { email, name: displayName, role: 'User' };
        try {
            const response = await axios.post('http://localhost:3001/users', userData);
            console.log(`User stored successfully: ${email}, ID: ${response.data.insertedId}`);
            return response.data;
        } catch (error) {
            console.error('Error storing user:', error.response?.data?.error || error.message);
            throw new Error(error.response?.data?.error || 'Failed to store user');
        }
    };

    useEffect(() => {
        const storedToken = localStorage.getItem('token');
        const validateToken = async () => {
            if (storedToken) {
                try {
                    const response = await axios.get('http://localhost:3001/users/me', {
                        headers: { Authorization: `Bearer ${storedToken}` },
                    });
                    setToken(storedToken);
                    setUser({ email: response.data.email, displayName: response.data.name });
                    setAdmin(response.data.role === 'Admin');
                    console.log('Token validated, user:', response.data.email);
                } catch (error) {
                    console.error('Invalid or expired token:', error.response?.data?.error || error.message);
                    localStorage.removeItem('token');
                    setToken(null);
                    setUser({});
                    setAdmin(false);
                    setAuthError('Session expired. Please log in again.');
                }
            }
            setIsLoading(false);
        };

        const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
            if (firebaseUser) {
                try {
                    const firebaseToken = await firebaseUser.getIdToken();
                    await loginToBackend(firebaseUser.email, firebaseToken);
                    setUser({ email: firebaseUser.email, displayName: firebaseUser.displayName });
                    setAuthError('');
                    console.log('Auth state changed, user:', firebaseUser.email);
                } catch (error) {
                    console.error('Error during auth state change:', error);
                    setUser({});
                    setAdmin(false);
                    setToken(null);
                    localStorage.removeItem('token');
                    setAuthError(error.message || 'Authentication failed');
                }
            } else {
                setUser({});
                setAdmin(false);
                setToken(null);
                localStorage.removeItem('token');
                setAuthError('');
                console.log('No Firebase user, clearing auth state');
            }
            if (!storedToken) {
                setIsLoading(false);
            }
        });

        if (storedToken) {
            validateToken();
        } else {
            setIsLoading(false);
        }

        return () => unsubscribe();
    }, [auth]);

    const logout = async () => {
        setIsLoading(true);
        setAuthError('');
        try {
            await signOut(auth);
            if (user.email && token) {
                await axios.delete('http://localhost:3001/cart', {
                    headers: { Authorization: `Bearer ${token}` },
                });
                console.log(`Cleared cart for ${user.email}`);
            }
            localStorage.removeItem('token');
            setUser({});
            setAdmin(false);
            setToken(null);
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