import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorAppointments from './DoctorAppointments';
import { fetchDoctorAppointments } from '../../../services/doctorDashboardService';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorAppointments: jest.fn(),
    DOCTOR_APPOINTMENT_STATUSES: ['Pending', 'Paid'],
    DOCTOR_APPOINTMENT_SORTS: ['date_asc', 'date_desc'],
    DOCTOR_APPOINTMENT_PAGE_SIZE: 10,
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

// The payment state is owned by the backend, so the page only reads the
// `paymentStatus` the API returned. The shared helpers turn it into a label
// and a tone.
jest.mock('../../../services/appointmentService', () => ({
    __esModule: true,
    appointmentPaymentLabel: (status) =>
        ({ pending: 'Payment pending', paid: 'Paid' }[status] || 'Unknown payment status'),
    appointmentPaymentTone: () => 'default',
}));

// The service is mocked, so the fixture is already a NORMALISED appointment:
// it carries the legacy `status`, the canonical `appointmentStatus` and the
// `bookingStatusLabel` the normaliser derived from it.
const appointment = (overrides = {}) => ({
    _id: 'appointment-1',
    doctorId: 'doctor-1',
    userEmail: 'patient@example.com',
    date: '2026-12-03T00:00:00.000Z',
    time: '09:30',
    status: 'Pending',
    appointmentStatus: 'Reserved',
    bookingStatusLabel: 'Pending',
    paymentStatus: 'pending',
    patient: { name: 'Pat Patient', email: 'patient@example.com' },
    ...overrides,
});

const response = (overrides = {}) => ({
    appointments: [appointment()],
    pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
    ...overrides,
});

const renderPage = () =>
    render(
        <MemoryRouter>
            <DoctorAppointments />
        </MemoryRouter>
    );

/** The query the service was last called with. */
const lastQuery = () =>
    fetchDoctorAppointments.mock.calls[fetchDoctorAppointments.mock.calls.length - 1][0];

beforeEach(() => {
    fetchDoctorAppointments.mockResolvedValue(response());
});

describe('DoctorAppointments listing', () => {
    test('shows a loading state while the appointments load', async () => {
        fetchDoctorAppointments.mockReturnValue(new Promise(() => {}));

        renderPage();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('loads the appointments exactly once', async () => {
        renderPage();

        await screen.findAllByText('Pat Patient');

        expect(fetchDoctorAppointments).toHaveBeenCalledTimes(1);
        expect(lastQuery()).toEqual({
            page: 1,
            limit: 10,
            status: '',
            startDate: '',
            endDate: '',
            sort: 'date_asc',
        });
    });

    test('renders the patient information of every appointment', async () => {
        renderPage();

        await screen.findAllByText('Pat Patient');

        expect(screen.getAllByText('Pat Patient').length).toBeGreaterThan(0);
        expect(screen.getAllByText('patient@example.com').length).toBeGreaterThan(0);
    });

    test('renders the appointment id, the date and the time', async () => {
        renderPage();

        await screen.findAllByText('Pat Patient');

        expect(screen.getAllByText('appointment-1').length).toBeGreaterThan(0);
        expect(screen.getAllByText('3 Dec 2026').length).toBeGreaterThan(0);
        expect(screen.getAllByText('9:30 AM').length).toBeGreaterThan(0);
    });

    test('uses a fallback when the patient could not be resolved', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({ appointments: [appointment({ patient: null })] })
        );

        renderPage();

        expect(await screen.findAllByText('Patient details unavailable')).not.toHaveLength(0);
        expect(screen.getAllByText('patient@example.com').length).toBeGreaterThan(0);
    });

    test('renders the canonical booking label of every appointment', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [
                    // A reserved appointment reads "Pending".
                    appointment(),
                    // A confirmed appointment reads "Booked". The legacy
                    // status stays "Paid", which must never become the
                    // booking label.
                    appointment({
                        _id: 'appointment-2',
                        status: 'Paid',
                        appointmentStatus: 'Confirmed',
                        bookingStatusLabel: 'Booked',
                        paymentStatus: 'paid',
                    }),
                ],
            })
        );

        renderPage();

        expect(await screen.findAllByText('Pending')).not.toHaveLength(0);
        expect(screen.getAllByText('Booked')).not.toHaveLength(0);
    });

    test('shows the booking label in the desktop table and in the mobile card', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [
                    appointment({
                        appointmentStatus: 'Confirmed',
                        bookingStatusLabel: 'Booked',
                    }),
                ],
            })
        );

        renderPage();

        // The table and the card list are both rendered, so the label appears
        // once in each of them.
        expect(await screen.findAllByText('Booked')).toHaveLength(2);
    });

    test('never falls back to the legacy status when the canonical one is missing', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [
                    appointment({
                        status: 'Paid',
                        appointmentStatus: null,
                        bookingStatusLabel: 'Unknown',
                    }),
                ],
            })
        );

        renderPage();

        expect(await screen.findAllByText('Unknown')).not.toHaveLength(0);
        expect(screen.queryAllByText('Paid')).toHaveLength(0);
    });

    test('shows the payment status the backend reported for every appointment', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [
                    appointment({ _id: 'appointment-1', paymentStatus: 'pending' }),
                    // The booking label stays "Pending" on purpose, so the
                    // "Paid" chip can only come from the payment status.
                    appointment({ _id: 'appointment-2', paymentStatus: 'paid' }),
                ],
            })
        );

        renderPage();

        expect(await screen.findAllByText('Payment pending')).not.toHaveLength(0);
        expect(screen.getAllByText('Paid')).not.toHaveLength(0);
    });

    test('never reports an appointment without a payment status as paid', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [appointment({ paymentStatus: undefined })],
            })
        );

        renderPage();

        expect(await screen.findAllByText('Unknown payment status')).not.toHaveLength(0);
        expect(screen.queryAllByText('Paid')).toHaveLength(0);
    });

    test('never offers a status the backend does not store', async () => {
        renderPage();

        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));

        const options = await screen.findAllByRole('option');
        const labels = options.map((option) => option.textContent);

        expect(labels).toEqual(['All statuses', 'Pending', 'Paid']);
        expect(labels).not.toContain('Confirmed');
        expect(labels).not.toContain('Completed');
        expect(labels).not.toContain('Cancelled');
    });

    test('shows the total appointment count', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({ pagination: { page: 1, limit: 10, total: 24, totalPages: 3 } })
        );

        renderPage();

        expect(await screen.findByText('24 appointments')).toBeInTheDocument();
    });

    test('shows an empty state when there are no appointments', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({
                appointments: [],
                pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
            })
        );

        renderPage();

        expect(await screen.findByText('No appointments found')).toBeInTheDocument();
    });

    test('shows an error state when the request fails', async () => {
        fetchDoctorAppointments.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor appointments' } },
        });

        renderPage();

        expect(
            await screen.findByText('Error fetching doctor appointments')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    test('retries the request when the error state is used', async () => {
        fetchDoctorAppointments.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error fetching doctor appointments' } },
        });

        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

        await waitFor(() => expect(fetchDoctorAppointments).toHaveBeenCalledTimes(2));
    });
});

describe('DoctorAppointments filtering', () => {
    test('filters by the Pending status', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));
        fireEvent.click(await screen.findByRole('option', { name: 'Pending' }));

        await waitFor(() => expect(lastQuery().status).toBe('Pending'));
        expect(lastQuery().page).toBe(1);
    });

    test('filters by the Paid status', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));
        fireEvent.click(await screen.findByRole('option', { name: 'Paid' }));

        await waitFor(() => expect(lastQuery().status).toBe('Paid'));
    });

    test('filters by a date range', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.change(screen.getByLabelText('Start date'), {
            target: { value: '2026-12-01' },
        });
        fireEvent.change(screen.getByLabelText('End date'), {
            target: { value: '2026-12-31' },
        });

        await waitFor(() => expect(lastQuery().startDate).toBe('2026-12-01'));
        expect(lastQuery().endDate).toBe('2026-12-31');
    });

    test('refuses an inverted date range and never sends it', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.change(screen.getByLabelText('Start date'), {
            target: { value: '2026-12-20' },
        });
        await waitFor(() => expect(lastQuery().startDate).toBe('2026-12-20'));

        const before = fetchDoctorAppointments.mock.calls.length;
        fireEvent.change(screen.getByLabelText('End date'), {
            target: { value: '2026-12-10' },
        });

        expect(
            await screen.findByText(/the start date must not be after the end date/i)
        ).toBeInTheDocument();
        expect(fetchDoctorAppointments).toHaveBeenCalledTimes(before);
        expect(lastQuery().endDate).toBe('');
    });

    test('clears every filter and returns to the first page', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));
        fireEvent.click(await screen.findByRole('option', { name: 'Paid' }));
        await waitFor(() => expect(lastQuery().status).toBe('Paid'));

        fireEvent.click(screen.getByRole('button', { name: /^clear$/i }));

        await waitFor(() => expect(lastQuery().status).toBe(''));
        expect(lastQuery()).toEqual({
            page: 1,
            limit: 10,
            status: '',
            startDate: '',
            endDate: '',
            sort: 'date_asc',
        });
    });

    test('sorts by the newest appointment first', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Sort'));
        fireEvent.click(await screen.findByRole('option', { name: 'Newest first' }));

        await waitFor(() => expect(lastQuery().sort).toBe('date_desc'));
        expect(lastQuery().page).toBe(1);
    });

    test('sorts by the oldest appointment first', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Sort'));
        fireEvent.click(await screen.findByRole('option', { name: 'Oldest first' }));

        await waitFor(() => expect(lastQuery().sort).toBe('date_asc'));
    });

    test('a filter change resets the pagination to the first page', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({ pagination: { page: 2, limit: 10, total: 24, totalPages: 3 } })
        );

        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));
        fireEvent.click(await screen.findByRole('option', { name: 'Paid' }));

        await waitFor(() => expect(lastQuery().page).toBe(1));
    });
});

describe('DoctorAppointments pagination', () => {
    test('renders the pagination controls when there is more than one page', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({ pagination: { page: 1, limit: 10, total: 24, totalPages: 3 } })
        );

        renderPage();

        expect(await screen.findByRole('navigation')).toBeInTheDocument();
    });

    test('moves to another page and keeps the filters', async () => {
        fetchDoctorAppointments.mockResolvedValue(
            response({ pagination: { page: 1, limit: 10, total: 24, totalPages: 3 } })
        );

        renderPage();
        await screen.findAllByText('Pat Patient');

        fireEvent.mouseDown(screen.getByLabelText('Status'));
        fireEvent.click(await screen.findByRole('option', { name: 'Paid' }));
        await waitFor(() => expect(lastQuery().status).toBe('Paid'));

        fireEvent.click(screen.getByRole('button', { name: 'Go to page 3' }));

        await waitFor(() => expect(lastQuery().page).toBe(3));
        expect(lastQuery().status).toBe('Paid');
    });

    test('respects the page size of the request', async () => {
        renderPage();
        await screen.findAllByText('Pat Patient');

        expect(lastQuery().limit).toBe(10);
    });
});
