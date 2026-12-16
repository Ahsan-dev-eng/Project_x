import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DoctorAppointmentDetails from './DoctorAppointmentDetails';
import { fetchDoctorAppointment } from '../../../services/doctorDashboardService';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorAppointment: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

// The payment state is owned by the backend, so the view only reads the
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

const renderPage = (state) =>
    render(
        <MemoryRouter initialEntries={[{ pathname: '/doctor/dashboard/appointments/appointment-1', state }]}>
            <Routes>
                <Route
                    path="/doctor/dashboard/appointments/:id"
                    element={<DoctorAppointmentDetails />}
                />
                <Route
                    path="/doctor/dashboard/appointments"
                    element={<div>Appointments list</div>}
                />
            </Routes>
        </MemoryRouter>
    );

beforeEach(() => {
    fetchDoctorAppointment.mockResolvedValue(appointment());
});

describe('DoctorAppointmentDetails', () => {
    test('shows a loading state while the appointment loads', async () => {
        fetchDoctorAppointment.mockReturnValue(new Promise(() => {}));

        renderPage();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('loads the appointment by its real id', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        expect(fetchDoctorAppointment).toHaveBeenCalledWith('appointment-1');
    });

    test('renders the appointment details', async () => {
        renderPage();

        expect(
            await screen.findByRole('heading', { name: 'Appointment Details', level: 4 })
        ).toBeInTheDocument();
        expect(screen.getByText('Pat Patient')).toBeInTheDocument();
        expect(screen.getByText('patient@example.com')).toBeInTheDocument();
        expect(screen.getByText('appointment-1')).toBeInTheDocument();
        expect(screen.getByText('3 Dec 2026')).toBeInTheDocument();
        expect(screen.getByText('9:30 AM')).toBeInTheDocument();
    });

    test('shows the payment status the backend reported', async () => {
        fetchDoctorAppointment.mockResolvedValue(
            appointment({ status: 'Pending', paymentStatus: 'paid' })
        );

        renderPage();

        // The booking label stays "Pending" on purpose, so the "Paid" chip
        // can only come from the payment status.
        expect(await screen.findAllByText('Paid')).not.toHaveLength(0);
        expect(screen.getByRole('group', { name: 'Payment status' })).toHaveTextContent('Paid');
    });

    test('shows the canonical booking label in the chip and in the status field', async () => {
        fetchDoctorAppointment.mockResolvedValue(
            appointment({
                status: 'Paid',
                appointmentStatus: 'Confirmed',
                bookingStatusLabel: 'Booked',
            })
        );

        renderPage();

        expect(await screen.findAllByText('Booked')).not.toHaveLength(0);
        expect(screen.getByRole('group', { name: 'Status' })).toHaveTextContent('Booked');
    });

    test('never falls back to the legacy status when the canonical one is missing', async () => {
        fetchDoctorAppointment.mockResolvedValue(
            appointment({
                status: 'Paid',
                appointmentStatus: null,
                bookingStatusLabel: 'Unknown',
            })
        );

        renderPage();

        expect(await screen.findAllByText('Unknown')).not.toHaveLength(0);
        expect(screen.getByRole('group', { name: 'Status' })).toHaveTextContent('Unknown');
        expect(screen.queryAllByText('Paid')).toHaveLength(0);
    });

    test('reuses the appointment of the list instead of asking again', async () => {
        renderPage({ appointment: appointment() });

        expect(await screen.findByText('Pat Patient')).toBeInTheDocument();
        expect(fetchDoctorAppointment).not.toHaveBeenCalled();
    });

    test('shows a not found state for an unknown appointment', async () => {
        fetchDoctorAppointment.mockRejectedValue({
            response: { status: 404, data: { error: 'Appointment not found' } },
        });

        renderPage();

        expect(await screen.findByText('Appointment not found')).toBeInTheDocument();
    });

    test('shows an error state when the request fails', async () => {
        fetchDoctorAppointment.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching doctor appointment' } },
        });

        renderPage();

        expect(
            await screen.findByText('Error fetching doctor appointment')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });

    test('retries the request when the error state is used', async () => {
        fetchDoctorAppointment.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error fetching doctor appointment' } },
        });

        renderPage();

        fireEvent.click(await screen.findByRole('button', { name: /try again/i }));

        await waitFor(() => expect(fetchDoctorAppointment).toHaveBeenCalledTimes(2));
    });

    test('goes back to the appointment list', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getAllByRole('button', { name: /back to my appointments/i })[0]);

        expect(await screen.findByText('Appointments list')).toBeInTheDocument();
    });

    test('offers no action that would change the appointment', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        ['accept', 'decline', 'confirm', 'complete', 'cancel', 'reschedule', 'pay'].forEach(
            (label) => {
                expect(screen.queryByRole('button', { name: new RegExp(label, 'i') })).toBeNull();
            }
        );
    });
});
