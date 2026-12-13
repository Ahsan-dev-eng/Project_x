/**
 * ============================================================================
 *  Tests for the patient dashboard summaries
 * ============================================================================
 *  The three summaries are the ONLY new patient dashboard surface, so this
 *  file verifies their data handling:
 *
 *   - the order count and the "most recent first" order of the recent orders;
 *   - the upcoming appointment rules: terminal statuses are excluded, an
 *     appointment in the past is excluded, the comparison happens in the
 *     APPOINTMENT'S OWN time zone, and the upcoming appointments are listed
 *     EARLIEST FIRST;
 *   - the health record counts and the profile completion;
 *   - that a failing section does not stop the other two from rendering and
 *     can be retried on its own.
 *
 *  The services are mocked, so no request ever leaves the test.
 * ============================================================================
 */
import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OrderSummary, { sortOrdersByDateDescending } from './OrderSummary';
import AppointmentSummary, {
    isUpcomingAppointment,
    selectUpcomingAppointments,
} from './AppointmentSummary';
import HealthRecordsSummary from './HealthRecordsSummary';
import { fetchOrdersByEmail } from '../../services/orderService';
import { fetchPatientAppointments } from '../../services/appointmentService';
import { fetchHealthRecordsOverview } from '../../services/healthRecordsService';

jest.mock('../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({
        user: { email: 'jane@example.com' },
        profile: { email: 'jane@example.com' },
        token: 'session-token',
    }),
}));

jest.mock('../../services/orderService', () => ({
    ...jest.requireActual('../../services/orderService'),
    fetchOrdersByEmail: jest.fn(),
}));

jest.mock('../../services/appointmentService', () => ({
    ...jest.requireActual('../../services/appointmentService'),
    fetchPatientAppointments: jest.fn(),
}));

jest.mock('../../services/healthRecordsService', () => ({
    ...jest.requireActual('../../services/healthRecordsService'),
    fetchHealthRecordsOverview: jest.fn(),
}));

/** A normalised order, exactly as `normaliseOrder` produces it. */
const order = (overrides = {}) => ({
    _id: 'order-1',
    email: 'jane@example.com',
    name: 'Jane',
    phoneNumber: '+15550100',
    address: '1 MediMart Way',
    items: [{ productId: 'medicine-1', medicineName: 'Panadol', quantity: 2, price: 5 }],
    status: 'Pending',
    totalPrice: 10,
    orderDate: '2026-12-01T10:00:00.000Z',
    paymentMethod: 'cod',
    paymentStatus: 'pending',
    fulfillmentStatus: 'pending',
    currency: 'usd',
    totalAmountCents: 1000,
    total: '10.00',
    stripeSessionId: '',
    ...overrides,
});

/** A normalised appointment, exactly as `normaliseAppointment` produces it. */
const appointment = (overrides = {}) => ({
    _id: 'appointment-1',
    doctorId: 'doctor-1',
    doctorName: 'Dr Jane Doe',
    doctorFee: 50,
    userEmail: 'jane@example.com',
    date: '2026-12-20T04:00:00.000Z',
    time: '10:00',
    localDateKey: '2026-12-20',
    localEndTime: '11:00',
    timeZone: 'Asia/Dhaka',
    utcOffsetMinutes: 360,
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    paymentMethod: 'stripe',
    currency: 'usd',
    totalAmountCents: 5000,
    total: '50.00',
    reservationExpiresAt: null,
    cancellationStatus: 'none',
    status: 'Pending',
    ...overrides,
});

/** A health record overview, exactly as the backend produces it. */
const overview = (overrides = {}) => ({
    profileComplete: true,
    profileCompletion: 60,
    counts: {
        medicalHistory: 4,
        allergies: 2,
        documents: 3,
        prescriptions: 5,
        consultations: 1,
        activeAccessGrants: 0,
    },
    lastUpdatedAt: '2026-12-10T08:00:00.000Z',
    ...overrides,
});

const renderSummary = (element) =>
    render(<MemoryRouter>{element}</MemoryRouter>);

beforeEach(() => {
    jest.clearAllMocks();
    fetchOrdersByEmail.mockResolvedValue([]);
    fetchPatientAppointments.mockResolvedValue([]);
    fetchHealthRecordsOverview.mockResolvedValue({ data: overview(), fixture: false });
});

describe('OrderSummary', () => {
    test('shows the total order count and the most recent orders first', async () => {
        fetchOrdersByEmail.mockResolvedValue([
            order({ _id: 'oldest', orderDate: '2026-01-01T10:00:00.000Z' }),
            order({ _id: 'newest', orderDate: '2026-06-01T10:00:00.000Z' }),
            order({ _id: 'middle', orderDate: '2026-03-01T10:00:00.000Z' }),
        ]);

        renderSummary(<OrderSummary />);

        const panel = await screen.findByTestId('dashboard-order-summary');
        // The count is the number of orders the backend returned.
        expect(await within(panel).findByText('3 orders')).toBeInTheDocument();

        const rows = within(panel).getAllByTestId('dashboard-order-row');
        expect(rows).toHaveLength(3);
        // The newest order comes first.
        expect(rows[0]).toHaveTextContent('1 Jun 2026');
        expect(rows[1]).toHaveTextContent('1 Mar 2026');
        expect(rows[2]).toHaveTextContent('1 Jan 2026');
    });

    test('sorts the orders by their date and keeps an undated order last', () => {
        const sorted = sortOrdersByDateDescending([
            order({ _id: 'undated', orderDate: null }),
            order({ _id: 'older', orderDate: '2026-01-01T10:00:00.000Z' }),
            order({ _id: 'newer', orderDate: '2026-06-01T10:00:00.000Z' }),
        ]);

        expect(sorted.map((entry) => entry._id)).toEqual(['newer', 'older', 'undated']);
    });

    test('shows an empty state when the patient has no orders', async () => {
        renderSummary(<OrderSummary />);

        expect(await screen.findByText('No orders yet')).toBeInTheDocument();
    });

    test('shows a retryable error when the order request fails', async () => {
        fetchOrdersByEmail.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching orders' } },
        });

        renderSummary(<OrderSummary />);

        const panel = await screen.findByTestId('dashboard-order-summary');
        expect(
            await within(panel).findByText(/we could not load this information/i)
        ).toBeInTheDocument();
        expect(within(panel).getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});

describe('AppointmentSummary upcoming rules', () => {
    // 2026-12-20T04:00:00Z is 10:00 in Asia/Dhaka and 23:00 on the previous
    // day in America/New_York.
    const instant = new Date('2026-12-20T04:00:00.000Z');

    test('excludes a terminal lifecycle from the upcoming appointments', () => {
        ['Completed', 'Cancelled', 'Expired'].forEach((appointmentStatus) => {
            expect(
                isUpcomingAppointment(appointment({ appointmentStatus }), instant)
            ).toBe(false);
        });

        expect(isUpcomingAppointment(appointment({ appointmentStatus: 'Reserved' }), instant)).toBe(true);
        expect(isUpcomingAppointment(appointment({ appointmentStatus: 'Confirmed' }), instant)).toBe(true);
    });

    test('excludes an appointment whose own local date and time have passed', () => {
        // The same instant is 10:00 in Asia/Dhaka, so a 09:00 slot has passed.
        expect(
            isUpcomingAppointment(
                appointment({ localDateKey: '2026-12-20', time: '09:00', timeZone: 'Asia/Dhaka' }),
                instant
            )
        ).toBe(false);
        expect(
            isUpcomingAppointment(
                appointment({ localDateKey: '2026-12-20', time: '11:00', timeZone: 'Asia/Dhaka' }),
                instant
            )
        ).toBe(true);
    });

    test('compares each appointment in its own time zone', () => {
        // In America/New_York the same instant is still 2026-12-19, so a
        // 2026-12-19 slot is still ahead of the patient there, while the same
        // slot has already passed for a doctor in Asia/Dhaka.
        const newYork = appointment({
            localDateKey: '2026-12-19',
            time: '23:00',
            timeZone: 'America/New_York',
        });
        const dhaka = appointment({
            localDateKey: '2026-12-19',
            time: '23:00',
            timeZone: 'Asia/Dhaka',
        });

        expect(isUpcomingAppointment(newYork, instant)).toBe(true);
        expect(isUpcomingAppointment(dhaka, instant)).toBe(false);
    });

    test('excludes an appointment with an unusable date, time or zone', () => {
        expect(
            isUpcomingAppointment(appointment({ localDateKey: null }), instant)
        ).toBe(false);
        expect(
            isUpcomingAppointment(appointment({ localDateKey: 'not-a-date' }), instant)
        ).toBe(false);
        expect(
            isUpcomingAppointment(appointment({ time: '' }), instant)
        ).toBe(false);
        expect(
            isUpcomingAppointment(appointment({ timeZone: 'Not/AZone' }), instant)
        ).toBe(false);
        expect(
            isUpcomingAppointment(appointment({ timeZone: null }), instant)
        ).toBe(false);
    });

    test('lists the upcoming appointments earliest first', () => {
        const upcoming = selectUpcomingAppointments(
            [
                appointment({ _id: 'third', localDateKey: '2026-12-22', time: '09:00' }),
                appointment({ _id: 'first', localDateKey: '2026-12-20', time: '11:00' }),
                appointment({ _id: 'second', localDateKey: '2026-12-20', time: '10:30' }),
                appointment({ _id: 'past', localDateKey: '2026-12-19', time: '09:00' }),
            ],
            instant
        );

        expect(upcoming.map((entry) => entry._id)).toEqual(['second', 'first', 'third']);
    });
});

describe('AppointmentSummary rendering', () => {
    test('shows the upcoming appointments and hides the historical ones', async () => {
        const upcoming = appointment({
            _id: 'upcoming',
            doctorName: 'Dr Upcoming',
            localDateKey: '2099-01-01',
            time: '09:00',
        });
        const historical = appointment({
            _id: 'historical',
            doctorName: 'Dr Historical',
            appointmentStatus: 'Completed',
            localDateKey: '2099-01-01',
            time: '09:00',
        });
        fetchPatientAppointments.mockResolvedValue([historical, upcoming]);

        renderSummary(<AppointmentSummary />);

        const panel = await screen.findByTestId('dashboard-appointment-summary');
        expect(await within(panel).findByText('1 upcoming')).toBeInTheDocument();
        expect(within(panel).getByText('Dr Upcoming')).toBeInTheDocument();
        // A completed appointment is never reported as upcoming.
        expect(within(panel).queryByText('Dr Historical')).not.toBeInTheDocument();
    });

    test('shows an empty state when nothing is upcoming', async () => {
        fetchPatientAppointments.mockResolvedValue([
            appointment({ appointmentStatus: 'Cancelled', localDateKey: '2099-01-01' }),
        ]);

        renderSummary(<AppointmentSummary />);

        expect(await screen.findByText('No upcoming appointments')).toBeInTheDocument();
    });

    test('shows a retryable error when the appointment request fails', async () => {
        fetchPatientAppointments.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching appointments' } },
        });

        renderSummary(<AppointmentSummary />);

        const panel = await screen.findByTestId('dashboard-appointment-summary');
        expect(
            await within(panel).findByText(/we could not load this information/i)
        ).toBeInTheDocument();
        expect(within(panel).getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});

describe('HealthRecordsSummary', () => {
    test('shows the record counts and the profile completion', async () => {
        renderSummary(<HealthRecordsSummary />);

        const panel = await screen.findByTestId('dashboard-health-records-summary');
        expect(await within(panel).findByText('60%')).toBeInTheDocument();
        expect(within(panel).getByText('Medical history entries')).toBeInTheDocument();
        expect(within(panel).getByText('Recorded allergies')).toBeInTheDocument();
        expect(within(panel).getByText('Medical documents')).toBeInTheDocument();
        expect(within(panel).getByText('Prescriptions')).toBeInTheDocument();
        expect(within(panel).getByText('4')).toBeInTheDocument();
        expect(within(panel).getByText('2')).toBeInTheDocument();
        expect(within(panel).getByText('3')).toBeInTheDocument();
        expect(within(panel).getByText('5')).toBeInTheDocument();
    });

    test('labels the sample data while the fixtures are active', async () => {
        fetchHealthRecordsOverview.mockResolvedValue({ data: overview(), fixture: true });

        renderSummary(<HealthRecordsSummary />);

        const panel = await screen.findByTestId('dashboard-health-records-summary');
        expect(
            await within(panel).findByText(/sample data — not your medical record/i)
        ).toBeInTheDocument();
    });

    test('shows a retryable error when the health record request fails', async () => {
        fetchHealthRecordsOverview.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching health records overview' } },
        });

        renderSummary(<HealthRecordsSummary />);

        const panel = await screen.findByTestId('dashboard-health-records-summary');
        expect(
            await within(panel).findByText(/we could not load this information/i)
        ).toBeInTheDocument();
        expect(within(panel).getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});

describe('Dashboard summary independence', () => {
    test('a failing section does not stop the other two from rendering', async () => {
        fetchOrdersByEmail.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching orders' } },
        });
        fetchPatientAppointments.mockResolvedValue([
            appointment({ doctorName: 'Dr Upcoming', localDateKey: '2099-01-01' }),
        ]);

        renderSummary(
            <>
                <OrderSummary />
                <AppointmentSummary />
                <HealthRecordsSummary />
            </>
        );

        await waitFor(() => {
            expect(screen.getByTestId('dashboard-order-summary')).toHaveTextContent(
                /we could not load this information/i
            );
        });

        // The other two sections still render their own data.
        expect(screen.getByTestId('dashboard-appointment-summary')).toHaveTextContent('Dr Upcoming');
        expect(screen.getByTestId('dashboard-health-records-summary')).toHaveTextContent('60%');
    });

    test('a failed section retries on its own', async () => {
        fetchOrdersByEmail.mockRejectedValueOnce({
            response: { status: 500, data: { error: 'Error fetching orders' } },
        });

        renderSummary(
            <>
                <OrderSummary />
                <HealthRecordsSummary />
            </>
        );

        const ordersPanel = await screen.findByTestId('dashboard-order-summary');
        await waitFor(() =>
            expect(within(ordersPanel).getByText(/we could not load this information/i)).toBeInTheDocument()
        );

        fetchOrdersByEmail.mockResolvedValue([order({ _id: 'recovered' })]);

        fireEvent.click(within(ordersPanel).getByRole('button', { name: /try again/i }));

        await waitFor(() =>
            expect(within(ordersPanel).getAllByTestId('dashboard-order-row')).toHaveLength(1)
        );
        // The retry only refetches the failed section.
        expect(fetchOrdersByEmail).toHaveBeenCalledTimes(2);
        expect(fetchHealthRecordsOverview).toHaveBeenCalledTimes(1);
    });
});
