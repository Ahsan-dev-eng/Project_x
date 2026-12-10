import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorDashboardHome from './DoctorDashboardHome';
import {
    fetchDoctorDashboardOverview,
    fetchDoctorProfile,
} from '../../../services/doctorDashboardService';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com', displayName: 'Dr Jane Doe' },
        role: 'Doctor',
    }),
}));

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorProfile: jest.fn(),
    fetchDoctorDashboardOverview: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

const profile = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    email: 'jane@example.com',
    qualifications: 'MBBS, MD',
    specializations: 'Cardiology',
    hospital: 'MediMart General Hospital',
    location: 'Colombo',
    verificationStatus: 'approved',
    profileComplete: true,
    profileCompletion: 90,
    ...overrides,
});

const overview = (overrides = {}) => ({
    verificationStatus: 'approved',
    verifiedAt: '2026-12-01T00:00:00.000Z',
    profileComplete: true,
    profileCompletion: 90,
    counts: {
        appointments: 12,
        appointmentsPending: 3,
        appointmentsPaid: 9,
        appointmentsUpcoming: 4,
        appointmentsToday: 1,
        consentingPatients: 5,
    },
    appointmentsByStatus: { Pending: 3, Paid: 9 },
    ...overrides,
});

const emptyOverview = () =>
    overview({
        counts: {
            appointments: 0,
            appointmentsPending: 0,
            appointmentsPaid: 0,
            appointmentsUpcoming: 0,
            appointmentsToday: 0,
            consentingPatients: 0,
        },
    });

const renderHome = () =>
    render(
        <MemoryRouter>
            <DoctorDashboardHome />
        </MemoryRouter>
    );

/**
 * The number shown on the summary card of the given label.
 *
 * The label of a summary card and the heading of an appointment panel can
 * carry the same wording, so the metric is read through its own group.
 */
const summaryValue = (label) =>
    within(screen.getByRole('group', { name: label })).getByText(/^\d+$/).textContent;

/** The action button of the quick navigation card with the given title. */
const quickActionButton = (title) =>
    within(screen.getByRole('group', { name: title })).getByRole('button');

beforeEach(() => {
    fetchDoctorProfile.mockResolvedValue(profile());
    fetchDoctorDashboardOverview.mockResolvedValue(overview());
});

describe('DoctorDashboardHome loading', () => {
    test('shows a loading state while the dashboard loads', () => {
        fetchDoctorProfile.mockReturnValue(new Promise(() => {}));
        fetchDoctorDashboardOverview.mockReturnValue(new Promise(() => {}));

        renderHome();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('requests every endpoint exactly once', async () => {
        renderHome();

        await screen.findByRole('heading', { name: /welcome, dr jane doe/i });

        expect(fetchDoctorProfile).toHaveBeenCalledTimes(1);
        expect(fetchDoctorDashboardOverview).toHaveBeenCalledTimes(1);
    });
});

describe('DoctorDashboardHome overview', () => {
    test('welcomes the doctor by their professional name', async () => {
        renderHome();

        expect(
            await screen.findByRole('heading', { name: /welcome, dr jane doe/i })
        ).toBeInTheDocument();
    });

    test('shows the verification status of the doctor', async () => {
        renderHome();

        expect(await screen.findByText('Approved')).toBeInTheDocument();
    });

    test('shows the profile completion of the doctor', async () => {
        renderHome();

        expect(await screen.findByText('90%')).toBeInTheDocument();
    });

    test('renders every overview counter from the API data', async () => {
        renderHome();

        await screen.findByRole('heading', { name: /welcome, dr jane doe/i });

        expect(summaryValue('Total appointments')).toBe('12');
        expect(summaryValue('Appointments today')).toBe('1');
        expect(summaryValue('Upcoming appointments')).toBe('4');
        expect(summaryValue('Pending appointments')).toBe('3');
        expect(summaryValue('Paid appointments')).toBe('9');
        expect(summaryValue('Consenting patients')).toBe('5');
    });

    test('offers a quick navigation to every other doctor section', async () => {
        renderHome();

        await screen.findByRole('heading', { name: /welcome, dr jane doe/i });

        expect(quickActionButton('My Profile')).toHaveTextContent('Open My Profile');
        expect(quickActionButton('My Appointments')).toHaveTextContent('Open My Appointments');
        expect(quickActionButton('My Patients')).toHaveTextContent('Open My Patients');
    });
});

describe('DoctorDashboardHome empty states', () => {
    test('shows the empty appointment states when there are no appointments', async () => {
        fetchDoctorDashboardOverview.mockResolvedValue(emptyOverview());

        renderHome();

        expect(
            await screen.findByText(/no upcoming appointments/i)
        ).toBeInTheDocument();
        expect(screen.getByText(/no appointments yet/i)).toBeInTheDocument();
    });

    test('shows the incomplete profile notice when the profile is incomplete', async () => {
        fetchDoctorProfile.mockResolvedValue(
            profile({ profileComplete: false, profileCompletion: 40 })
        );
        fetchDoctorDashboardOverview.mockResolvedValue(
            overview({ profileComplete: false, profileCompletion: 40 })
        );

        renderHome();

        expect(await screen.findByText('Profile incomplete')).toBeInTheDocument();
        expect(screen.getByText('40%')).toBeInTheDocument();
    });
});


describe('DoctorDashboardHome failure states', () => {
    test('shows an error state when the overview request fails', async () => {
        fetchDoctorDashboardOverview.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor dashboard overview' } },
        });

        renderHome();

        expect(
            await screen.findByText('Error fetching doctor dashboard overview')
        ).toBeInTheDocument();
        // The failed request never signs the doctor out.
        expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument();
    });

    test('shows an error state when the profile request fails', async () => {
        fetchDoctorProfile.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor profile' } },
        });

        renderHome();

        expect(
            await screen.findByText('Error fetching doctor profile')
        ).toBeInTheDocument();
    });

    test('keeps the overview visible when only the profile request fails', async () => {
        fetchDoctorProfile.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor profile' } },
        });

        renderHome();

        await screen.findByText('Error fetching doctor profile');

        expect(screen.getByText('Total appointments')).toBeInTheDocument();
        expect(summaryValue('Total appointments')).toBe('12');
    });

    test('retries a failed request when the try again button is used', async () => {
        fetchDoctorDashboardOverview.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error fetching doctor dashboard overview' } },
        });

        renderHome();

        const retry = await screen.findByRole('button', { name: /try again/i });
        fireEvent.click(retry);

        await waitFor(() => expect(fetchDoctorDashboardOverview).toHaveBeenCalledTimes(2));
        expect(
            await screen.findByText('Total appointments')
        ).toBeInTheDocument();
    });
});
