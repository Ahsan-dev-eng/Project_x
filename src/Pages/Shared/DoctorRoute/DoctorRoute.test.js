import React from 'react';
import { render, screen } from '@testing-library/react';
import DoctorRoute from './DoctorRoute';

const mockNavigate = jest.fn();

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockUseAuth(),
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
    doctorVerificationStatus: null,
    doctorVerificationLoading: false,
    doctorVerificationError: '',
    refreshDoctorVerification: jest.fn(),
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

    test('refuses an ordinary User account', () => {
        mockUseAuth.mockReturnValue(authState({ role: 'User' }));

        renderGuard();

        expect(screen.getByText(/this area is for approved doctors/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
        // A non-doctor is refused on role alone; the verification state is never used.
        expect(mockUseAuth().refreshDoctorVerification).not.toHaveBeenCalled();
    });

    test('waits for the database-backed profile before deciding', () => {
        mockUseAuth.mockReturnValue(authState({ role: '', profileLoaded: false }));

        renderGuard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    test('fails closed when the profile could not be loaded', () => {
        // The profile lookup finished but the role is unknown, so the access
        // is denied instead of waiting for a profile that never arrives.
        mockUseAuth.mockReturnValue(
            authState({ role: '', profile: null, profileLoaded: true, profileError: 'load failed' })
        );

        renderGuard();

        expect(screen.getByText(/your account could not be verified/i)).toBeInTheDocument();
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('admits an approved Doctor account', () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor', doctorVerificationStatus: 'approved' }));

        renderGuard();

        expect(screen.getByText('Doctor only content')).toBeInTheDocument();
    });

    test('shows a spinner while the verification status is loading', () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor', doctorVerificationLoading: true }));

        renderGuard();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('shows a retryable error when verification could not be confirmed', () => {
        // A network/server failure is NOT the same as not-approved.
        mockUseAuth.mockReturnValue(
            authState({ role: 'Doctor', doctorVerificationError: 'We could not confirm your doctor verification status.' })
        );

        renderGuard();

        expect(screen.getByText(/your doctor verification could not be confirmed/i)).toBeInTheDocument();
        expect(screen.getByText(/we could not confirm your doctor verification status/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
        // The denial wording must NOT be shown for an API failure.
        expect(screen.queryByText(/not approved yet/i)).not.toBeInTheDocument();
    });

    test('refuses a Doctor whose application is not approved', () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor', doctorVerificationStatus: 'suspended' }));

        renderGuard();

        expect(screen.getByText(/your doctor application is not approved yet/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test.each(['pending', 'under-review', 'requires-changes', 'rejected', 'suspended', null])(
        'refuses a Doctor whose application status is %s',
        (verificationStatus) => {
            mockUseAuth.mockReturnValue(authState({ role: 'Doctor', doctorVerificationStatus: verificationStatus }));

            renderGuard();

            expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
        }
    );

    test('does not treat an Admin account as a doctor', () => {
        mockUseAuth.mockReturnValue(authState({ role: 'Admin', admin: true }));

        renderGuard();

        expect(screen.getByText(/this area is for approved doctors/i)).toBeInTheDocument();
        expect(screen.queryByText('Doctor only content')).not.toBeInTheDocument();
    });

    test('never issues its own verification request', () => {
        // DoctorRoute reads the shared auth state; it must not call any
        // doctor-application service itself.
        mockUseAuth.mockReturnValue(authState({ role: 'Doctor', doctorVerificationStatus: 'approved' }));

        renderGuard();

        expect(screen.getByText('Doctor only content')).toBeInTheDocument();
        expect(mockUseAuth().refreshDoctorVerification).not.toHaveBeenCalled();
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
