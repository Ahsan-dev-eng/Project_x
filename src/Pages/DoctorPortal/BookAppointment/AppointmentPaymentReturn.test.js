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
    forgetPendingAppointment,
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

const SUCCESS_ROUTE = '/appointments/payment/success';

const renderReturn = (outcome, route = SUCCESS_ROUTE) =>
    render(
        <MemoryRouter initialEntries={[route]}>
            <AppointmentPaymentReturn outcome={outcome} />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    fetchAppointmentById.mockResolvedValue(appointment());
    // The Stripe return carries the appointment id as a query parameter, and
    // the remembered pending appointment is the fallback for a checkout that
    // was started before the query parameter existed.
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

describe('AppointmentPaymentReturn identifier recovery', () => {
    test('recovers the appointment id from the URL query parameter', async () => {
        // The browser storage is GONE, so the URL is the only source left.
        readPendingAppointment.mockReturnValue(null);

        renderReturn('success', '/appointments/payment/success?appointmentId=appointment-9');

        await waitFor(() => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-9'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('falls back to the remembered pending appointment when the URL carries no id', async () => {
        renderReturn('success');

        await waitFor(() => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-1'));
        expect(
            await screen.findByText('Your payment is still being processed')
        ).toBeInTheDocument();
    });

    test('the URL id wins over the remembered pending appointment', async () => {
        renderReturn('success', '/appointments/payment/success?appointmentId=appointment-9');

        await waitFor(() => expect(fetchAppointmentById).toHaveBeenCalledWith('appointment-9'));
        expect(fetchAppointmentById).not.toHaveBeenCalledWith('appointment-1');
    });

    test('a missing identifier asks the customer to open the appointment list', async () => {
        readPendingAppointment.mockReturnValue(null);

        renderReturn('success');

        expect(
            await screen.findByText(/could not identify the appointment of this payment/i)
        ).toBeInTheDocument();
        expect(fetchAppointmentById).not.toHaveBeenCalled();
    });
});

describe('AppointmentPaymentReturn pending record', () => {
    test('keeps the remembered appointment while the payment is still pending', async () => {
        // The id only exists in the browser and the payment is still pending,
        // so the record is kept for a later refresh.
        renderReturn('success');

        await screen.findByText('Your payment is still being processed');
        expect(forgetPendingAppointment).not.toHaveBeenCalled();
    });

    test('forgets the remembered appointment once the payment reached a final state', async () => {
        fetchAppointmentById.mockResolvedValue(
            appointment({ appointmentStatus: 'Confirmed', paymentStatus: 'paid' })
        );

        renderReturn('success');

        await screen.findByText('Your appointment is confirmed');
        expect(forgetPendingAppointment).toHaveBeenCalled();
    });

    test('forgets the redundant remembered appointment when the URL carried the id', async () => {
        renderReturn('success', '/appointments/payment/success?appointmentId=appointment-9');

        await screen.findByText('Your payment is still being processed');
        expect(forgetPendingAppointment).toHaveBeenCalled();
    });
});

describe('AppointmentPaymentReturn never trusts the redirect', () => {
    test('the redirect alone never confirms the appointment', async () => {
        // The url carries the id, but the BACKEND still reports a reserved,
        // unpaid appointment, so the page must not claim a confirmed booking.
        renderReturn('success', '/appointments/payment/success?appointmentId=appointment-9');

        await screen.findByText('Your payment is still being processed');
        expect(screen.queryByText('Your appointment is confirmed')).not.toBeInTheDocument();
        expect(screen.queryByText('Payment received')).not.toBeInTheDocument();
        expect(screen.queryByText('Paid')).not.toBeInTheDocument();
        // The page only READS the status - it never writes one.
        expect(fetchAppointmentById).toHaveBeenCalledTimes(1);
    });
});
