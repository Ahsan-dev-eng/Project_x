/**
 * Tests for the Stripe return page.
 *
 * The page must NEVER assume a payment. It reads the real status from the
 * backend, so a pending payment stays pending until the backend confirms
 * it.
 */
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AppointmentPaymentReturn from './AppointmentPaymentReturn';
import {
    fetchAppointmentById,
    readPendingAppointment,
} from '../../../services/appointmentService';

jest.mock('../../../services/appointmentService', () => ({
    __esModule: true,
    fetchAppointmentById: jest.fn(),
    rememberPendingAppointment: jest.fn(),
    readPendingAppointment: jest.fn(),
    forgetPendingAppointment: jest.fn(),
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

jest.mock('../../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

const appointment = (overrides = {}) => ({
    _id: 'appointment-1',
    doctorName: 'Dr Jane Doe',
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    localDateKey: '2026-12-01',
    time: '09:00',
    timeZone: 'Asia/Dhaka',
    ...overrides,
});

const renderReturn = (outcome) =>
    render(
        <MemoryRouter>
            <AppointmentPaymentReturn outcome={outcome} />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    fetchAppointmentById.mockResolvedValue(appointment());
    // The Stripe return carries no appointment id of its own, so the page
    // reads it from the browser.
    readPendingAppointment.mockReturnValue({
        appointmentId: 'appointment-1',
        stripeSessionId: 'cs_test_123',
    });
});

describe('AppointmentPaymentReturn success', () => {
    test('reads the real status of the appointment from the backend', async () => {
        renderReturn('success');

        await waitFor(() => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-1'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('a pending payment is never reported as paid', async () => {
        renderReturn('success');

        await screen.findByText('Your payment is still being processed');
        expect(screen.queryByText('Your appointment is confirmed')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    });

    test('reports a confirmed appointment only when the backend confirmed it', async () => {
        fetchAppointmentById.mockResolvedValue(
            appointment({ appointmentStatus: 'Confirmed', paymentStatus: 'paid' })
        );

        renderReturn('success');

        expect(
            await screen.findByText('Your appointment is confirmed')
        ).toBeInTheDocument();
    });
});

describe('AppointmentPaymentReturn cancellation', () => {
    test('explains the cancellation and never marks the appointment as paid', async () => {
        renderReturn('cancel');

        expect(
            await screen.findByText('The Stripe checkout was cancelled')
        ).toBeInTheDocument();
        expect(screen.queryByText('Your appointment is confirmed')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
    });

    test('shows the real status of the appointment instead of assuming one', async () => {
        renderReturn('cancel');

        await waitFor(() => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-1'));
        expect(await screen.findByText('Reserved')).toBeInTheDocument();
        expect(await screen.findByText('Payment pending')).toBeInTheDocument();
    });
});
