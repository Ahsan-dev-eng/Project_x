/**
 * Tests for the patient appointment history.
 *
 * The page must show the LIFECYCLE and the PAYMENT of an appointment as two
 * separate states, and it must cancel a reserved appointment through the
 * guarded cancellation route.
 *
 * It must also show the INVOICE of a VERIFIED payment: the invoice number of a
 * COMPLETED invoice with a download action, the generation state of every
 * other invoice, and a visible message when a download fails. The invoice is
 * only ever requested for an appointment the backend reports as `paid`.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MyAppointment from './MyAppointment';
import {
    cancelAppointment,
    fetchPatientAppointments,
} from '../../../services/appointmentService';
import api from '../../../services/api';
import swal from '../../../services/notification';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com' },
        profile: { email: 'jane@example.com' },
        token: 'session-token',
    }),
}));

jest.mock('../../../services/api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
    },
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

/** An appointment whose payment the backend already verified. */
const paidAppointment = {
    _id: 'appointment-paid',
    doctorName: 'Dr Jane Doe',
    appointmentStatus: 'Confirmed',
    paymentStatus: 'paid',
    localDateKey: '2026-12-02',
    time: '10:00',
    timeZone: 'Asia/Dhaka',
    total: '50.00',
    currency: 'usd',
};

/**
 * The invoice number of the backend.
 *
 * It is the FULL appointment ObjectId hex - the frontend never formats it.
 */
const invoiceNumber = '68a1b2c3d4e5f60718293a4b';

/** The invoice metadata the backend answers with. */
const invoiceMetadata = (generationStatus) => ({
    invoiceId: 'invoice-1',
    invoiceNumber,
    appointmentId: paidAppointment._id,
    amountCents: 5000,
    total: '50.00',
    currency: 'usd',
    paymentReference: 'pi_test_123',
    paymentStatus: 'paid',
    generationStatus,
    generatedAt: generationStatus === 'completed' ? '2026-12-01T10:30:00.000Z' : null,
    downloadUrl: `/appointments/invoice/${paidAppointment._id}/download`,
});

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

describe('MyAppointment invoice', () => {
    let createObjectUrl;
    let revokeObjectUrl;
    let clickedLinks;

    /**
     * Answers the two invoice requests of the backend.
     *
     * @param {{generationStatus?: string, downloadError?: object}} options the
     *   generation state and the optional download failure
     */
    const mockInvoiceApi = ({ generationStatus = 'completed', downloadError = null } = {}) => {
        api.get.mockImplementation((url) => {
            if (url.endsWith('/download')) {
                if (downloadError) return Promise.reject(downloadError);
                return Promise.resolve({ data: new Blob(['invoice-pdf']) });
            }
            if (url.startsWith('/appointments/invoice/')) {
                return Promise.resolve({ data: invoiceMetadata(generationStatus) });
            }
            return Promise.reject(new Error(`Unexpected request: ${url}`));
        });
    };

    beforeEach(() => {
        // The expected failures are logged by the component, so the test output
        // stays readable.
        jest.spyOn(console, 'error').mockImplementation(() => {});

        createObjectUrl = jest.fn(() => 'blob:mock-url');
        revokeObjectUrl = jest.fn();
        window.URL.createObjectURL = createObjectUrl;
        window.URL.revokeObjectURL = revokeObjectUrl;

        clickedLinks = [];
        // The real click would navigate; the mock keeps jsdom still.
        HTMLAnchorElement.prototype.click = function mockClick() {
            clickedLinks.push(this);
            return undefined;
        };
    });

    afterEach(() => {
        console.error.mockRestore();
    });

    test('shows the invoice number and enables the download of a completed invoice', async () => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        mockInvoiceApi({ generationStatus: 'completed' });

        renderPage();

        // The payment status is reported by the backend and stays separate from
        // the booking status.
        expect(await screen.findByText('Paid')).toBeInTheDocument();

        const invoiceLine = await screen.findByText(new RegExp(invoiceNumber));
        expect(invoiceLine).toHaveTextContent(invoiceNumber);
        expect(screen.getByRole('button', { name: /download invoice/i })).toBeEnabled();
    });

    test.each([
        ['pending', 'Invoice being prepared'],
        ['generating', 'Invoice being generated'],
        ['failed', 'Invoice generation failed'],
    ])('does not offer a download for a %s invoice', async (generationStatus, message) => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        mockInvoiceApi({ generationStatus });

        renderPage();

        expect(await screen.findByText(message)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /download invoice/i })).not.toBeInTheDocument();
    });

    test('never asks for the invoice of an unpaid appointment', async () => {
        fetchPatientAppointments.mockResolvedValue([reservedAppointment]);
        api.get.mockImplementation(() => Promise.reject(new Error('Unexpected invoice request')));

        renderPage();

        expect(await screen.findByText('Dr Jane Doe')).toBeInTheDocument();
        expect(api.get).not.toHaveBeenCalled();
    });

    test('a refresh asks the backend again and shows the fresh state', async () => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        api.get.mockImplementation((url) => {
            if (url.endsWith('/download')) {
                return Promise.resolve({ data: new Blob(['invoice-pdf']) });
            }
            // The first answer is still pending, the second one is completed.
            if (api.get.mock.calls.length === 1) {
                return Promise.resolve({ data: invoiceMetadata('pending') });
            }
            return Promise.resolve({ data: invoiceMetadata('completed') });
        });

        renderPage();

        expect(await screen.findByText('Invoice being prepared')).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /download invoice/i })).not.toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

        expect(await screen.findByText(/Invoice number:/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /download invoice/i })).toBeEnabled();
        // The cached answer was bypassed, so the backend was asked a second time.
        expect(api.get).toHaveBeenCalledTimes(2);
    });

    test('downloads the invoice PDF and revokes the temporary object URL', async () => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        mockInvoiceApi({ generationStatus: 'completed' });

        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /download invoice/i }));

        await waitFor(() => expect(createObjectUrl).toHaveBeenCalledTimes(1));
        expect(api.get).toHaveBeenCalledWith(
            `/appointments/invoice/${paidAppointment._id}/download`,
            { responseType: 'blob' }
        );
        expect(clickedLinks).toHaveLength(1);
        expect(clickedLinks[0].download).toBe(`MediMart_Invoice_${invoiceNumber}.pdf`);
        // The link is removed from the document again.
        expect(document.body.contains(clickedLinks[0])).toBe(false);
        await waitFor(() => expect(revokeObjectUrl).toHaveBeenCalledWith('blob:mock-url'));
    });

    test('shows a visible message when the invoice download fails', async () => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        mockInvoiceApi({
            generationStatus: 'completed',
            downloadError: { response: { status: 500, data: { error: 'boom' } } },
        });

        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /download invoice/i }));

        expect(await screen.findByText(/invoice could not be downloaded/i)).toBeInTheDocument();
    });

    test('asks the backend for the appointments and the invoice exactly once', async () => {
        fetchPatientAppointments.mockResolvedValue([paidAppointment]);
        mockInvoiceApi({ generationStatus: 'completed' });

        renderPage();

        expect(await screen.findByText(/Invoice number:/)).toBeInTheDocument();
        expect(fetchPatientAppointments).toHaveBeenCalledTimes(1);
        expect(api.get).toHaveBeenCalledTimes(1);
        expect(api.get).toHaveBeenCalledWith(`/appointments/invoice/${paidAppointment._id}`);
    });
});
