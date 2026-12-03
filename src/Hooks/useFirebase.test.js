import React from 'react';
import { render, waitFor } from '@testing-library/react';
import { act } from 'react';
import useFirebase from './useFirebase';
import api from '../services/api';
import { getCurrentUserProfile } from '../services/doctorApplicationsService';
import { __firebaseUser as mockFirebaseUser } from '../services/firebaseAuth';
import { onAuthStateChanged } from 'firebase/auth';

let authStateListener;

jest.mock('firebase/auth', () => ({
    createUserWithEmailAndPassword: jest.fn(),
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
        post: jest.fn(() => Promise.resolve({ data: { token: 'session-token', admin: false } })),
        patch: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    setSessionToken: jest.fn(),
    clearSessionToken: jest.fn(),
    getSessionToken: jest.fn(() => null),
    AUTH_ERROR_EVENT: 'mediMart:auth-error',
}));

jest.mock('../services/doctorApplicationsService', () => ({
    __esModule: true,
    getCurrentUserProfile: jest.fn(),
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

beforeEach(() => {
    jest.clearAllMocks();
    authStateListener = null;
    api.post.mockResolvedValue({ data: { token: 'session-token', admin: false } });

    // CRA enables `resetMocks`, so the implementations of the mocked modules
    // are restored for every test.
    onAuthStateChanged.mockImplementation((auth, callback) => {
        authStateListener = callback;
        return () => {};
    });
});

describe('useFirebase profile refresh', () => {
    test('loads the database-backed profile once the session exists', async () => {
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'User',
            firebaseUid: 'firebase-uid-1',
        });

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
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'User',
            firebaseUid: 'firebase-uid-1',
        });

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });
        await waitFor(() => expect(view.current.role).toBe('User'));

        // The administrator approves the application in the meantime.
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'Doctor',
            firebaseUid: 'firebase-uid-1',
        });

        await act(async () => {
            await view.current.refreshProfile();
        });

        await waitFor(() => expect(view.current.role).toBe('Doctor'));
        expect(view.current.profile.role).toBe('Doctor');
    });

    test('keeps the Admin role and the admin flag', async () => {
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'admin@example.com',
            name: 'Admin',
            role: 'Admin',
            firebaseUid: 'firebase-uid-1',
        });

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

        consoleError.mockRestore();
    });

    test('does not request the profile twice during one authentication transition', async () => {
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'User',
            firebaseUid: 'firebase-uid-1',
        });

        renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
            await authStateListener(mockFirebaseUser);
        });

        expect(getCurrentUserProfile).toHaveBeenCalledTimes(1);
    });

    test('exposes the refresh method through the hook', async () => {
        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'User',
            firebaseUid: 'firebase-uid-1',
        });

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        expect(typeof view.current.refreshProfile).toBe('function');
    });

    test('never trusts a role that was cached in localStorage', async () => {
        window.localStorage.setItem('role', 'Admin');
        window.localStorage.setItem('userRole', 'Doctor');

        getCurrentUserProfile.mockResolvedValue({
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'User',
            firebaseUid: 'firebase-uid-1',
        });

        const view = renderHookValue();

        await act(async () => {
            await authStateListener(mockFirebaseUser);
        });

        // The role is the one the backend reported, never the cached one.
        await waitFor(() => expect(view.current.role).toBe('User'));
        expect(view.current.admin).toBe(false);
    });
});
