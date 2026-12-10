/**
 * Tests for the patient appointment history.
 *
 * The page must show the LIFECYCLE and the PAYMENT of an appointment as two
 * separate states, and it must cancel a reserved appointment through the
 * guarded cancellation route.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyAppointment from './MyAppointment';
import {
    cancelAppointment,
    fetchPatientAppointments,
} from '../../../services/appointmentService';
import swal from '../../../services/notification';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com' },
        profile: { email: 'jane@example.com' },
        token: 'session-token',
    }),
}));

jest.mock('../../../services/appointmentService', () => ({
    __esModule: true,
    cancelAppointment: jest.fn(),
    fetchPatientAppointments: jest.fn(),
    describeAppointmentError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    appointmentLifecycleLabel: (status) => status || 'Unknown status',
    appointmentLifecycleTone: () => 'default',
    appointmentPaymentLabel: (status) =>
        ({ pending: 'Payment pending', paid: 'Paid' }[status] || 'Unknown payment status'),
    appointmentPaymentTone: () => 'default',
    isCanonicalAppointment: (appointment) => Boolean(appointment?.appointmentStatus),
    formatLocalDateKey: (dateKey) => dateKey || '',
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: {
        fire: jest.fn(),
    },
}));

const reservedAppointment = {
    _id: 'appointment-1',
    doctorName: 'Dr Jane Doe',
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    localDateKey: '2026-12-01',
    time: '09:00',
    timeZone: 'Asia/Dhaka',
    total: '50.00',
    currency: 'usd',
};

const renderPage = () =>
    render(
        <MemoryRouter>
            <MyAppointment />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    fetchPatientAppointments.mockResolvedValue([reservedAppointment]);
    cancelAppointment.mockResolvedValue({ cancelled: true, appointment: reservedAppointment });
    // The patient confirms the cancellation in the dialog.
    swal.fire.mockResolvedValue({ isConfirmed: true, isDismissed: false });
});

describe('MyAppointment history', () => {
    test('reads the history of the signed-in patient', async () => {
        renderPage();

        await waitFor(() =>
            expect(fetchPatientAppointments).toHaveBeenCalledWith('jane@example.com')
        );
        expect(await screen.findByText('Dr Jane Doe')).toBeInTheDocument();
    });

    test('shows the appointment status and the payment status separately', async () => {
        renderPage();

        expect(await screen.findByText('Reserved')).toBeInTheDocument();
        expect(screen.getByText('Payment pending')).toBeInTheDocument();
        // A pending payment is never reported as paid.
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    });

    test('cancels a reserved appointment through the guarded cancel route', async () => {
        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /cancel appointment/i }));

        await waitFor(() =>
            expect(cancelAppointment).toHaveBeenCalledWith(
                'appointment-1',
                expect.objectContaining({ time: '09:00' })
            )
        );
    });
});
