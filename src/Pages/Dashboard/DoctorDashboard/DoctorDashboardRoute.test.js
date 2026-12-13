import React from 'react';
import { render, screen } from '@testing-library/react';
import App from '../../../App';
import { getDoctorApplicationStatus } from '../../../services/doctorApplicationsService';
import {
    fetchDoctorDashboardOverview,
    fetchDoctorProfile,
} from '../../../services/doctorDashboardService';

/**
 * The auth state the mocked `useFirebase` hook reports. It is a mutable
 * object so a test can sign a user in or out before mounting the app.
 */
const mockAuthState = {
    user: {},
    token: null,
    admin: false,
    isLoading: false,
    authError: '',
    authErrorCode: '',
    verificationMessage: '',
    resendVerificationEmail: jest.fn(),
    profile: null,
    role: '',
    profileLoaded: true,
    profileError: '',
    profileLoading: false,
    doctorVerificationStatus: null,
    doctorVerificationLoading: false,
    doctorVerificationError: '',
    refreshProfile: jest.fn(),
    retryProfile: jest.fn(),
    refreshDoctorVerification: jest.fn(),
    registerUser: jest.fn(),
    loginUser: jest.fn(),
    logout: jest.fn(),
};

jest.mock('../../../Hooks/useFirebase', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

jest.mock('../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    submitDoctorApplication: jest.fn(),
    getDoctorApplicationStatus: jest.fn(),
    resubmitDoctorApplication: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    isNoDoctorApplicationError: () => false,
    RESUBMITTABLE_STATUSES: ['requires-changes', 'rejected'],
    DOCTOR_APPLICATION_STATUSES: [
        'pending',
        'under-review',
        'requires-changes',
        'approved',
        'rejected',
        'suspended',
    ],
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

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorProfile: jest.fn(),
    fetchDoctorDashboardOverview: jest.fn(),
    fetchDoctorAppointments: jest.fn(() =>
        Promise.resolve({
            appointments: [],
            pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
        })
    ),
    fetchDoctorAppointment: jest.fn(),
    fetchDoctorConsentingPatients: jest.fn(() => Promise.resolve([])),
    fetchDoctorPatientConsent: jest.fn(() =>
        Promise.resolve({
            patientId: 'patient-1',
            patientName: 'Pat Patient',
            recordScopes: [],
            status: 'Active',
        })
    ),
    fetchDoctorPatientRecords: jest.fn(() => Promise.resolve([])),
    downloadDoctorPatientDocument: jest.fn(() => Promise.resolve('document.pdf')),
    DOCTOR_APPOINTMENT_STATUSES: ['Pending', 'Paid'],
    DOCTOR_APPOINTMENT_SORTS: ['date_asc', 'date_desc'],
    DOCTOR_APPOINTMENT_PAGE_SIZE: 10,
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

// Mounting the whole <App /> resolves the lazy routes on the fly, which is
// slower than the default per-test budget. The very first mount of the
// patient dashboard also has to transform the `jspdf` bundle, so the budget
// is generous.
jest.setTimeout(240000);

const signOut = () => {
    mockAuthState.user = {};
    mockAuthState.token = null;
    mockAuthState.admin = false;
    mockAuthState.role = '';
    mockAuthState.isLoading = false;
    mockAuthState.profileLoaded = true;
    mockAuthState.profileError = '';
    mockAuthState.doctorVerificationStatus = null;
    mockAuthState.doctorVerificationLoading = false;
    mockAuthState.doctorVerificationError = '';
};

const signInAs = (role, overrides = {}) => {
    mockAuthState.user = { email: 'jane@example.com', displayName: 'Dr Jane Doe' };
    // The token stays null so the cart provider skips its network refresh.
    mockAuthState.token = null;
    mockAuthState.admin = role === 'Admin';
    mockAuthState.role = role;
    mockAuthState.isLoading = false;
    mockAuthState.profileLoaded = true;
    mockAuthState.profileError = '';
    // A Doctor account is approved unless the test overrides it.
    mockAuthState.doctorVerificationStatus = role === 'Doctor' ? 'approved' : null;
    mockAuthState.doctorVerificationLoading = false;
    mockAuthState.doctorVerificationError = '';
    Object.assign(mockAuthState, overrides);
};

const approvedApplication = {
    verificationStatus: 'approved',
    applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
    applicationNote: '',
    credentialsSubmitted: true,
    credentialCount: 1,
};

beforeEach(() => {
    signOut();
    // CRA enables `resetMocks`, so the implementations are restored per test.
    getDoctorApplicationStatus.mockResolvedValue(approvedApplication);
    fetchDoctorProfile.mockResolvedValue({
        name: 'Dr Jane Doe',
        verificationStatus: 'approved',
        profileComplete: true,
        profileCompletion: 90,
    });
    fetchDoctorDashboardOverview.mockResolvedValue({
        verificationStatus: 'approved',
        profileComplete: true,
        profileCompletion: 90,
        counts: {
            appointments: 0,
            appointmentsPending: 0,
            appointmentsPaid: 0,
            appointmentsUpcoming: 0,
            appointmentsToday: 0,
            consentingPatients: 0,
        },
    });
});

describe('doctor dashboard route protection', () => {
    test('sends an unauthenticated visitor to the login page', async () => {
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        expect(
            await screen.findByRole('heading', { name: /welcome back/i }, { timeout: 60000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /welcome, dr jane doe/i })
        ).not.toBeInTheDocument();
    });

    test('admits an approved Doctor account', async () => {
        signInAs('Doctor');
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        expect(
            await screen.findByRole('heading', { name: /welcome, dr jane doe/i }, { timeout: 60000 })
        ).toBeInTheDocument();
    });

    test('refuses an ordinary User account', async () => {
        signInAs('User');
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        expect(
            await screen.findByText(/this area is for approved doctors/i, {}, { timeout: 60000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /welcome, dr jane doe/i })
        ).not.toBeInTheDocument();
    });

    test('refuses an Admin account', async () => {
        signInAs('Admin');
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        expect(
            await screen.findByText(/this area is for approved doctors/i, {}, { timeout: 60000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /welcome, dr jane doe/i })
        ).not.toBeInTheDocument();
    });

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended'])(
        'refuses a Doctor whose application is %s',
        async (verificationStatus) => {
            signInAs('Doctor', { doctorVerificationStatus: verificationStatus });
            window.history.pushState({}, '', '/doctor/dashboard');

            render(<App />);

            expect(
                await screen.findByText(
                    /your doctor application is not approved yet/i,
                    {},
                    { timeout: 60000 }
                )
            ).toBeInTheDocument();
            expect(
                screen.queryByRole('heading', { name: /welcome, dr jane doe/i })
            ).not.toBeInTheDocument();
        }
    );

    test('does not redirect while the authentication is still loading', async () => {
        signInAs('Doctor', { isLoading: true });
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        // The guard waits instead of sending the doctor to the login page, so
        // no redirect loop can happen while the profile is loading.
        await screen.findByRole('progressbar');
        expect(
            screen.queryByRole('heading', { name: /welcome back/i })
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('heading', { name: /welcome, dr jane doe/i })
        ).not.toBeInTheDocument();
    });

    test('does not redirect while the database profile is still loading', async () => {
        signInAs('Doctor', { profileLoaded: false });
        window.history.pushState({}, '', '/doctor/dashboard');

        render(<App />);

        await screen.findByRole('progressbar');
        expect(
            screen.queryByRole('heading', { name: /welcome back/i })
        ).not.toBeInTheDocument();
    });
});

describe('doctor dashboard leaves the existing dashboards alone', () => {
    test('keeps the User dashboard reachable for an ordinary account', async () => {
        signInAs('User');
        window.history.pushState({}, '', '/dashboard');

        render(<App />);

        // The User sidebar is untouched by the Doctor Dashboard.
        expect(
            await screen.findByRole('button', { name: 'My Orders' }, { timeout: 180000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'Manage Doctors' })
        ).not.toBeInTheDocument();
    });

    test('keeps the Admin dashboard reachable for an administrator', async () => {
        signInAs('Admin');
        window.history.pushState({}, '', '/dashboard/manageorders');

        render(<App />);

        // The Admin sidebar is untouched by the Doctor Dashboard.
        expect(
            await screen.findByRole('button', { name: 'Manage Orders' }, { timeout: 180000 })
        ).toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: 'My Patients' })
        ).not.toBeInTheDocument();
    });
});
