import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorProfile from './DoctorProfile';
import {
    fetchDoctorProfile,
    updateDoctorProfile,
} from '../../../services/doctorDashboardService';

/**
 * The Axios client is mocked so the REAL service module can be loaded. That
 * keeps the pure update serializer (`toProfileUpdatePayload`) under test
 * instead of a copy of it.
 */
jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        patch: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    ...jest.requireActual('../../../services/doctorDashboardService'),
    fetchDoctorProfile: jest.fn(),
    updateDoctorProfile: jest.fn(),
    uploadDoctorProfileImage: jest.fn(),
    removeDoctorProfileImage: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

const profile = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    email: 'jane@example.com',
    qualifications: 'MBBS, MD',
    specializations: 'Cardiology',
    department: 'Internal Medicine',
    experience: 8,
    contact: '+94 11 234 5678',
    hospital: 'MediMart General Hospital',
    location: 'Colombo',
    consultation_fee: 45,
    availability: ['Monday', 'Wednesday'],
    rating: 4.5,
    verificationStatus: 'approved',
    verifiedAt: '2026-12-01T00:00:00.000Z',
    licenseNumberOnFile: true,
    profileComplete: true,
    profileCompletion: 90,
    ...overrides,
});

/**
 * The value of the labelled profile field.
 *
 * The name of the doctor also appears in the card heading, so every field is
 * read through its own group instead of through a plain text query.
 */
const fieldValue = (label) =>
    within(screen.getByRole('group', { name: label })).getByRole('definition').textContent;

const renderProfile = () =>
    render(
        <MemoryRouter>
            <DoctorProfile />
        </MemoryRouter>
    );

beforeEach(() => {
    fetchDoctorProfile.mockResolvedValue(profile());
    updateDoctorProfile.mockResolvedValue(profile());
});

/** Opens the editor and waits for the form to be on screen. */
const openEditor = async () => {
    renderProfile();
    fireEvent.click(await screen.findByRole('button', { name: /edit profile/i }));
    await screen.findByLabelText('Full name');
};

/** Opens the editor of the page that is already on screen. */
const enterEditor = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /edit profile/i }));
    await screen.findByLabelText('Full name');
};

/** The value of an editor field. */
const editorValue = (label) => screen.getByLabelText(label).value;

describe('DoctorProfile', () => {
    test('shows a loading state while the profile loads', () => {
        fetchDoctorProfile.mockReturnValue(new Promise(() => {}));

        renderProfile();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('renders the professional information of the doctor', async () => {
        renderProfile();

        expect(
            await screen.findByRole('heading', { name: 'My Profile', level: 4 })
        ).toBeInTheDocument();

        expect(
            screen.getByRole('heading', { name: 'Dr Jane Doe', level: 6 })
        ).toBeInTheDocument();
        expect(fieldValue('Full name')).toBe('Dr Jane Doe');
        expect(fieldValue('Account email')).toBe('jane@example.com');
        expect(fieldValue('Specialization')).toBe('Cardiology');
        expect(fieldValue('Department')).toBe('Internal Medicine');
        expect(fieldValue('Qualifications')).toBe('MBBS, MD');
        expect(fieldValue('Experience')).toBe('8 years');
        expect(fieldValue('Hospital')).toBe('MediMart General Hospital');
        expect(fieldValue('Location')).toBe('Colombo');
        expect(fieldValue('Contact')).toBe('+94 11 234 5678');
        expect(fieldValue('Availability')).toBe('Monday, Wednesday');
        expect(fieldValue('Consultation fee')).toBe('$45.00');
        expect(fieldValue('Patient rating')).toBe('4.5 / 5');
        expect(fieldValue('Approved on')).toBe('1 Dec 2026');
    });

    test('shows the verification status of the doctor', async () => {
        renderProfile();

        expect(await screen.findByText('Approved')).toBeInTheDocument();
    });

    test('reports that a licence is on file without showing the number', async () => {
        renderProfile();

        await screen.findByRole('heading', { name: 'My Profile', level: 4 });

        expect(screen.getByText('Yes')).toBeInTheDocument();
        // The backend never returns the licence number itself.
        expect(screen.queryByText(/BMDC-/i)).not.toBeInTheDocument();
    });

    test('shows an error state when the profile request fails', async () => {
        fetchDoctorProfile.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor profile' } },
        });

        renderProfile();

        expect(
            await screen.findByText('Error fetching doctor profile')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    test('shows a dash for a value the backend did not send', async () => {
        fetchDoctorProfile.mockResolvedValue(
            profile({ hospital: '', location: '', qualifications: '' })
        );

        renderProfile();

        await screen.findByRole('heading', { name: 'My Profile', level: 4 });

        expect(screen.getAllByText('—')).toHaveLength(3);
    });
});

describe('DoctorProfile editor', () => {
    test('opens the editor with the existing values', async () => {
        await openEditor();

        expect(editorValue('Full name')).toBe('Dr Jane Doe');
        expect(editorValue('Specialization')).toBe('Cardiology');
        expect(editorValue('Department')).toBe('Internal Medicine');
        expect(editorValue('Qualifications')).toBe('MBBS, MD');
        expect(editorValue('Years of experience')).toBe('8');
        expect(editorValue('Consultation fee (USD)')).toBe('45');
        expect(editorValue('Hospital')).toBe('MediMart General Hospital');
        expect(editorValue('Location')).toBe('Colombo');
        expect(editorValue('Contact')).toBe('+94 11 234 5678');
    });

    test('keeps the availability schedule out of the editor', async () => {
        await openEditor();

        expect(screen.queryByLabelText('Availability')).not.toBeInTheDocument();
    });

    test('saves the changed fields and refreshes the profile', async () => {
        await openEditor();

        fireEvent.change(screen.getByLabelText('Full name'), {
            target: { value: 'Dr Jane Smith' },
        });
        fireEvent.change(screen.getByLabelText('Consultation fee (USD)'), {
            target: { value: '55.50' },
        });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => expect(updateDoctorProfile).toHaveBeenCalledTimes(1));
        expect(updateDoctorProfile).toHaveBeenCalledWith({
            name: 'Dr Jane Smith',
            consultation_fee: 55.5,
        });
        // The profile is read back from the backend after the change.
        await waitFor(() => expect(fetchDoctorProfile).toHaveBeenCalledTimes(2));
        expect(
            await screen.findByText('Your profile has been updated.')
        ).toBeInTheDocument();
    });

    test('cancel restores the original values and sends nothing', async () => {
        await openEditor();

        fireEvent.change(screen.getByLabelText('Full name'), {
            target: { value: 'Dr Jane Smith' },
        });
        fireEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

        expect(updateDoctorProfile).not.toHaveBeenCalled();
        expect(
            await screen.findByRole('heading', { name: 'Dr Jane Doe', level: 6 })
        ).toBeInTheDocument();

        // The editor is opened again with the values that are still saved.
        await enterEditor();
        expect(editorValue('Full name')).toBe('Dr Jane Doe');
    });

    test('rejects an invalid consultation fee', async () => {
        await openEditor();

        fireEvent.change(screen.getByLabelText('Consultation fee (USD)'), {
            target: { value: '45.999' },
        });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        expect(
            await screen.findByText('Consultation fee must be a number with at most two decimal places')
        ).toBeInTheDocument();
        expect(updateDoctorProfile).not.toHaveBeenCalled();
    });

    test('rejects an experience that is not a whole number of years', async () => {
        await openEditor();

        fireEvent.change(screen.getByLabelText('Years of experience'), {
            target: { value: '12.5' },
        });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        expect(
            await screen.findByText('Experience must be a whole number of years')
        ).toBeInTheDocument();
        expect(updateDoctorProfile).not.toHaveBeenCalled();
    });

    test('keeps the entered values and shows the error when the save fails', async () => {
        updateDoctorProfile.mockRejectedValue({
            response: { status: 400, data: { error: 'Invalid consultation fee' } },
        });
        await openEditor();

        fireEvent.change(screen.getByLabelText('Consultation fee (USD)'), {
            target: { value: '60' },
        });
        fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

        expect(await screen.findByText('Invalid consultation fee')).toBeInTheDocument();
        expect(editorValue('Consultation fee (USD)')).toBe('60');
    });

    test('prevents a duplicate submission', async () => {
        let resolveUpdate;
        updateDoctorProfile.mockReturnValue(
            new Promise((resolve) => {
                resolveUpdate = resolve;
            })
        );
        await openEditor();

        fireEvent.change(screen.getByLabelText('Full name'), {
            target: { value: 'Dr Jane Smith' },
        });
        const saveButton = screen.getByRole('button', { name: /save changes/i });
        fireEvent.click(saveButton);

        await waitFor(() => expect(updateDoctorProfile).toHaveBeenCalledTimes(1));
        // The button is disabled while the request is in flight.
        expect(screen.getByRole('button', { name: /saving…/i })).toBeDisabled();

        resolveUpdate(profile());
        await waitFor(() =>
            expect(screen.getByText('Your profile has been updated.')).toBeInTheDocument()
        );
    });
});
