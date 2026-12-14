import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import HealthRecords from './HealthRecords';

const mockAuthState = {
    user: { email: 'jane@example.com' },
    admin: false,
    role: 'User',
    doctorVerificationStatus: null,
    doctorVerificationLoading: false,
    doctorVerificationError: '',
    refreshDoctorVerification: jest.fn(),
    profileLoaded: true,
    profileError: '',
    profileLoading: false,
    retryProfile: jest.fn(),
    isLoading: false,
};

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => mockAuthState,
}));

/**
 * The record sections are stubbed here, because THIS test file is about the
 * ACCESS CONTROL of the shell. Every section has its own test file, so the
 * real pages are covered elsewhere. Stubbing them keeps this test free of
 * requests and free of asynchronous state updates.
 */
jest.mock('./HealthRecordsOverview', () => ({
    __esModule: true,
    default: () => <div>Health records overview</div>,
}));
jest.mock('./PatientHealthProfile', () => ({
    __esModule: true,
    default: () => <div>Patient health profile</div>,
}));
jest.mock('./MedicalHistory', () => ({
    __esModule: true,
    default: () => <div>Medical history</div>,
}));
jest.mock('./AllergyManagement', () => ({
    __esModule: true,
    default: () => <div>Allergy management</div>,
}));
jest.mock('./MedicalDocumentManagement', () => ({
    __esModule: true,
    default: () => <div>Medical documents</div>,
}));
jest.mock('./PrescriptionHistory', () => ({
    __esModule: true,
    default: () => <div>Prescription history</div>,
}));
jest.mock('./ConsultationHistory', () => ({
    __esModule: true,
    default: () => <div>Consultation history</div>,
}));
jest.mock('./AccessConsentManagement', () => ({
    __esModule: true,
    default: () => <div>Access and consent</div>,
}));
jest.mock('../../Shared/Footer/MarketplaceFooter', () => ({
    __esModule: true,
    default: () => <div>Footer</div>,
}));

/** Reports the current location so a redirect can be asserted. */
const LocationProbe = () => {
    const location = useLocation();
    return <span data-testid="location">{location.pathname}</span>;
};

const renderHealthRecords = (initialPath = '/dashboard/records') =>
    render(
        <MemoryRouter initialEntries={[initialPath]}>
            <Routes>
                <Route path="/dashboard/records/*" element={<HealthRecords />} />
                {/* The catch-all keeps an unmatched route from warning. */}
                <Route path="*" element={null} />
            </Routes>
            <LocationProbe />
        </MemoryRouter>
    );

const currentPath = () => screen.getByTestId('location').textContent;

beforeEach(() => {
    mockAuthState.admin = false;
    mockAuthState.role = 'User';
    mockAuthState.doctorVerificationStatus = null;
    mockAuthState.doctorVerificationLoading = false;
    mockAuthState.doctorVerificationError = '';
    mockAuthState.refreshDoctorVerification.mockClear();
    mockAuthState.profileLoaded = true;
    mockAuthState.profileError = '';
    mockAuthState.profileLoading = false;
    mockAuthState.retryProfile.mockClear();
});

describe('HealthRecords access control', () => {
    test('lets a User read their own health records', () => {
        renderHealthRecords();

        expect(screen.getByText('Health records overview')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'My Health Records' })).toBeInTheDocument();
        expect(screen.queryByText(/access denied/i)).not.toBeInTheDocument();
    });

    test('refuses an Admin account', () => {
        mockAuthState.admin = true;
        mockAuthState.role = 'Admin';
        renderHealthRecords();

        expect(screen.getByText(/access denied/i)).toBeInTheDocument();
        expect(screen.getByText(/health records are available to patients only/i)).toBeInTheDocument();
        // The patient records are never rendered for an administrator.
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
        // An administrator is never sent to the doctor application page.
        expect(screen.queryByRole('button', { name: 'View my application' })).not.toBeInTheDocument();
    });

    test('sends an approved Doctor account to the Doctor Dashboard', async () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'approved';
        renderHealthRecords();

        await waitFor(() => expect(currentPath()).toBe('/doctor/dashboard'));
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });

    test('refuses an unapproved Doctor account', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'pending';
        renderHealthRecords();

        expect(screen.getByText(/access denied/i)).toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
        // The doctor is offered its own application status page.
        expect(screen.getByRole('button', { name: 'View my application' })).toBeInTheDocument();
    });

    test('refuses an unknown role instead of showing the patient records', () => {
        mockAuthState.role = 'Pharmacist';
        renderHealthRecords();

        expect(screen.getByText(/access denied/i)).toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });
});

describe('HealthRecords profile and verification states', () => {
    test('shows a retryable error when the profile request failed', () => {
        mockAuthState.profileError = 'Your profile could not be loaded. Please try again.';
        renderHealthRecords();

        expect(screen.getByText(/your account could not be verified/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });

    test('shows a finite unavailable state when the profile never resolved', () => {
        // The lookup finished without an error but never produced a profile.
        mockAuthState.profileLoaded = false;
        mockAuthState.profileLoading = false;
        renderHealthRecords();

        expect(screen.getByText(/your profile is unavailable/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // The state is FINITE: no spinner is left on the screen for ever.
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });

    test('shows a retryable error when the doctor verification request failed', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationError = 'We could not confirm your doctor verification status.';
        renderHealthRecords();

        expect(screen.getByText(/doctor verification could not be confirmed/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        // A failed request is NOT treated as an unapproved application.
        expect(screen.queryByText(/access denied/i)).not.toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });

    test('shows an unavailable state for an unrecognised doctor verification status', () => {
        mockAuthState.role = 'Doctor';
        mockAuthState.doctorVerificationStatus = 'archived';
        renderHealthRecords();

        expect(screen.getByText(/doctor verification status is unavailable/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
        expect(screen.queryByText('Health records overview')).not.toBeInTheDocument();
    });
});
