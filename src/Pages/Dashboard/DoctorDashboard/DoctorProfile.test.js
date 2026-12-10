import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorProfile from './DoctorProfile';
import { fetchDoctorProfile } from '../../../services/doctorDashboardService';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorProfile: jest.fn(),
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
});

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
