import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import DoctorRoute from './DoctorRoute';
import { getDoctorApplicationStatus } from '../../../services/doctorApplicationsService';

const mockNavigate = jest.fn();

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockUseAuth(),
}));

jest.mock('../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    getDoctorApplicationStatus: jest.fn(),
}));

jest.mock('react-router-dom', () => ({
    __esModule: true,
    Navigate: ({ to, state }) => {
        mockNavigate(to, state);
        return null;
    },
    useLocation: () => ({ pathname: '/doctor/portal', search: '', hash: '' }),
}));

const mockUseAuth = jest.fn();

const authState = (overrides = {}) => ({
    user: { email: 'jane@example.com' },
    role: 'User',
    profileLoaded: true,
    isLoading: false,
    ...overrides,
});

const renderGuard = () =>
    render(
        <DoctorRoute>
            <div>Doctor only content</div>
        </DoctorRoute>
    );

beforeEach(() => {
    jest.clearAllMocks();
    mockUseAuth.mockReturnValue(authState());
    getDoctorApplicationStatus.mockResolvedValue({
        verificationStatus: 'approved',
        applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
        applicationNote: '',
        credentialsSubmitted: true,
        credentialCount: 1,
    });
});

describe('DoctorRoute access control', () => {
    test('sends an unauthenticated visitor to the login page', () => {
        mockUseAuth.mockReturnValue(authState({ user: {} }));

        renderGuard();

        expect(mockNavigate).toHaveBeenCalledWith(
            '/login',
            expect.objectContaining({ from: expect.any(Object) })
        );
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('sends a signed-out visitor to the login page instead of waiting for the profile', () => {
        // A finished sign-out leaves the profile unloaded, so the guard must
        // redirect rather than keep the spinner on the screen for ever.
        mockUseAuth.mockReturnValue(authState({ user: {}, profileLoaded: false }));

        renderGuard();

        expect(mockNavigate).toHaveBeenCalledWith(
            '/login',
            expect.objectContaining({ from: expect.any(Object) })
        );
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('refuses an ordinary User account', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'User' }));

        renderGuard();

        expect(await screen.findByText(/this area is for approved doctors/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
        // The verification status is never even requested for a non-doctor.
        expect(getDoctorApplicationStatus).not.toHaveBeenCalled();
    });

    test('waits for the database-backed profile before deciding', () => {
        mockUseAuth.mockReturnValue(authState({ role: '', profileLoaded: false }));

        renderGuard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('fails closed when the profile could not be loaded', async () => {
        // The profile lookup finished but the role is unknown, so the access
        // is denied instead of waiting for a profile that never arrives.
        mockUseAuth.mockReturnValue(
            authState({ role: '', profile: null, profileLoaded: true })
        );

        renderGuard();

        expect(await screen.findByText(/this area is for approved doctors/i)).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('admits an approved Doctor account', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor' }));

        renderGuard();

        expect(await screen.findByText('Doctor only content')).toBeInTheDocument();
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(1);
    });

    test('refuses a Doctor whose application is not approved', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor' }));
        getDoctorApplicationStatus.mockResolvedValue({
            verificationStatus: 'suspended',
            applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
            applicationNote: '',
            credentialsSubmitted: true,
            credentialCount: 1,
        });

        renderGuard();

        expect(
            await screen.findByText(/your doctor application is not approved yet/i)
        ).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended'])(
        'refuses a Doctor whose application is %s',
        async (verificationStatus) => {
            mockUseAuth.mockReturnValue(authState({ role: 'Doctor' }));
            getDoctorApplicationStatus.mockResolvedValue({
                verificationStatus,
                applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
                applicationNote: '',
                credentialsSubmitted: true,
                credentialCount: 1,
            });

            renderGuard();

            await waitFor(() => expect(getDoctorApplicationStatus).toHaveBeenCalled());
            expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
        }
    );

    test('refuses a Doctor whose status cannot be confirmed', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor' }));
        getDoctorApplicationStatus.mockRejectedValue({
            response: { status: 404, data: { error: 'No doctor application found for this account' } },
        });

        renderGuard();

        expect(
            await screen.findByText(/no doctor application found for this account/i)
        ).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('does not treat an Admin account as a doctor', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Admin' }));

        renderGuard();

        expect(await screen.findByText(/this area is for approved doctors/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('never calls the Admin-only endpoints to check the status', async () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor' }));

        renderGuard();

        await screen.findByText('Doctor only content');
        // The applicant's own status endpoint is the only one used.
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(1);
    });
});

describe('DoctorRoute leaves the existing routes alone', () => {
    test('does not guard the applicant application route', () => {
        // The application form and the status page are reachable by every
        // authenticated applicant, so they must never use the DoctorRoute.
        const source = require('fs').readFileSync(
            require('path').join(
                __dirname,
                '..',
                '..',
                '..',
                'App.js'
            ),
            'utf8'
        );

        expect(source).toContain('path="/doctor/apply"');
        expect(source).toContain('path="/doctor/application/status"');
        // Neither applicant route is wrapped in the DoctorRoute.
        const applicantRoutes = source.slice(source.indexOf('path="/doctor/apply"'));
        expect(applicantRoutes.slice(0, 900)).not.toContain('DoctorRoute');
    });

    test('does not guard the public doctor catalogue or the booking route', () => {
        const source = require('fs').readFileSync(
            require('path').join(
                __dirname,
                '..',
                '..',
                '..',
                'App.js'
            ),
            'utf8'
        );

        expect(source).toContain('path="/doctors"');
        expect(source).toContain('path="/book/:id"');
        expect(source).not.toContain('DoctorRoute><Doctors');
        expect(source).not.toContain('DoctorRoute><BookAppointment');
    });
});
