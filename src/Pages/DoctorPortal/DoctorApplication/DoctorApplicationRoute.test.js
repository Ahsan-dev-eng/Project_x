import React from 'react';
import { render, screen } from '@testing-library/react';
import App from '../../../App';
import { getDoctorApplicationStatus } from '../../../services/doctorApplicationsService';

/**
 * The auth state the mocked `useFirebase` hook reports. It is a mutable
 * object so a test can sign a user in or out before mounting the app.
 */
const authState = {
    user: {},
    token: null,
    admin: false,
    isLoading: false,
    authError: '',
    role: 'User',
};

jest.mock('../../../Hooks/useFirebase', () => ({
    __esModule: true,
    default: () => authState,
}));

jest.mock('../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    submitDoctorApplication: jest.fn(),
    getDoctorApplicationStatus: jest.fn(() =>
        Promise.resolve({
            verificationStatus: 'pending',
            applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
            applicationNote: '',
            credentialsSubmitted: true,
            credentialCount: 1,
        })
    ),
    resubmitDoctorApplication: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    isNoDoctorApplicationError: (error) =>
        error?.response?.status === 404 &&
        error?.response?.data?.error === 'No doctor application found for this account',
    RESUBMITTABLE_STATUSES: ['requires-changes', 'rejected'],
    applicationStatusLabel: (status) =>
        ({
            pending: 'Pending review',
            'under-review': 'Under review',
            'requires-changes': 'Changes requested',
            approved: 'Approved',
            rejected: 'Rejected',
            suspended: 'Suspended',
        }[status] || 'Unknown status'),
    applicationStatusTone: (status) =>
        ({
            pending: 'warning',
            'under-review': 'info',
            'requires-changes': 'warning',
            approved: 'success',
            rejected: 'error',
            suspended: 'error',
        }[status] || 'default'),
}));

const signOut = () => {
    authState.user = {};
    authState.token = null;
    authState.admin = false;
    authState.role = 'User';
};

// Mounting the whole <App /> resolves the lazy routes on the fly, which is
// slower than the default per-test budget.
jest.setTimeout(30000);

const signInAsUser = () => {
    authState.user = { email: 'jane@example.com', displayName: 'Dr Jane Doe' };
    // The token stays null so the cart provider skips its network refresh —
    // the route guard only depends on the signed-in email.
    authState.token = null;
    authState.admin = false;
    // An ordinary account: it has NO Doctor role yet.
    authState.role = 'User';
};

beforeEach(() => {
    signOut();
    // CRA enables `resetMocks`, so the implementation is restored per test.
    getDoctorApplicationStatus.mockResolvedValue({
        verificationStatus: 'pending',
        applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
        applicationNote: '',
        credentialsSubmitted: true,
        credentialCount: 1,
    });
});

describe('doctor application route protection', () => {
    test('redirects an unauthenticated visitor to the login page', async () => {
        window.history.pushState({}, '', '/doctor/apply');

        render(<App />);

        // The existing authentication flow takes over for anonymous visitors.
        expect(
            await screen.findByRole('heading', { name: /welcome back/i }, { timeout: 20000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /apply as a doctor/i })
        ).not.toBeInTheDocument();
    });

    test('lets an authenticated User without the Doctor role reach the form', async () => {
        signInAsUser();
        window.history.pushState({}, '', '/doctor/apply');

        render(<App />);

        expect(
            await screen.findByRole('heading', { name: /apply as a doctor/i }, { timeout: 20000 })
        ).toBeInTheDocument();
    });

    test('redirects an unauthenticated visitor away from the status page', async () => {
        window.history.pushState({}, '', '/doctor/application/status');

        render(<App />);

        expect(
            await screen.findByRole('heading', { name: /welcome back/i }, { timeout: 20000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /your doctor application/i })
        ).not.toBeInTheDocument();
    });

    test('lets an authenticated User without the Doctor role reach the status page', async () => {
        signInAsUser();
        window.history.pushState({}, '', '/doctor/application/status');

        render(<App />);

        expect(
            await screen.findByRole('heading', { name: /your doctor application/i }, { timeout: 20000 })
        ).toBeInTheDocument();
    });
});
