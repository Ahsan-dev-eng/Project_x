/**
 * Tests for the patient booking page.
 *
 * The service layer is mocked, so the tests assert what the PAGE sends and
 * what it does with the answer of the backend.
 */
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BookAppointment from './BookAppointment';
import {
    createAppointment,
    fetchDoctorAvailability,
    resolveBookingIdempotencyKey,
} from '../../../services/appointmentService';
import { fetchDoctorProfile } from '../../../services/doctorService';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ user: { email: 'jane@example.com' } }),
}));

jest.mock('../../../services/appointmentService', () => ({
    __esModule: true,
    createAppointment: jest.fn(),
    fetchDoctorAvailability: jest.fn(),
    resolveBookingIdempotencyKey: jest.fn(),
    rememberPendingAppointment: jest.fn(),
    clearBookingAttempt: jest.fn(),
    describeAppointmentError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    isAmbiguousBookingError: (error) => !error?.response?.status,
    formatLocalDateKey: (dateKey) => dateKey || '',
    formatSlotTime: (slot) => slot?.time || '',
}));

jest.mock('../../../services/doctorService', () => ({
    __esModule: true,
    fetchDoctorProfile: jest.fn(),
    describeDoctorProfileError: () => 'The doctor could not be loaded.',
}));

// The navigation bar needs the cart context, which this page does not use.
jest.mock('../../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

const availability = {
    doctorId: 'doctor-1',
    timeZone: 'Asia/Dhaka',
    days: [
        {
            date: '2026-12-01',
            weekday: 'Tuesday',
            availableSlotCount: 1,
            capacity: 20,
            remaining: 1,
            fullyBooked: false,
            slots: [{ time: '09:00', endTime: '10:00' }],
        },
    ],
};

const booking = {
    appointmentId: 'appointment-1',
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
    stripeSessionId: 'cs_test_123',
};

const renderPage = () =>
    render(
        <MemoryRouter initialEntries={['/book/doctor-1']}>
            <Routes>
                <Route path="/book/:id" element={<BookAppointment />} />
                <Route path="/doctors" element={<div>Doctors</div>} />
            </Routes>
        </MemoryRouter>
    );

/** Picks the date and the slot the backend returned. */
const selectSlot = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /2026-12-01/ }));
    fireEvent.click(await screen.findByRole('button', { name: '09:00' }));
};

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    fetchDoctorAvailability.mockResolvedValue(availability);
    fetchDoctorProfile.mockResolvedValue({
        _id: 'doctor-1',
        name: 'Dr Jane Doe',
        specializations: 'Cardiology',
        consultationFee: 50,
    });
    createAppointment.mockResolvedValue(booking);
    resolveBookingIdempotencyKey.mockReturnValue('mediMart-booking-abc');
    // The redirect is a browser navigation, so it is stubbed for the test.
    delete window.location;
    window.location = { assign: jest.fn() };
});

describe('BookAppointment availability', () => {
    test('loads the availability and lets the patient select a returned slot', async () => {
        renderPage();

        expect(await screen.findByRole('button', { name: /2026-12-01/ })).toBeInTheDocument();

        await selectSlot();

        expect(screen.getByRole('button', { name: /confirm and pay securely/i })).toBeEnabled();
    });

    test('shows the doctor’s time zone and never invents a slot', async () => {
        renderPage();

        expect(await screen.findByText(/Asia\/Dhaka/)).toBeInTheDocument();
        // Only the slot the backend returned can be picked.
        expect(screen.queryByRole('button', { name: '10:00' })).not.toBeInTheDocument();
    });
});

describe('BookAppointment submission', () => {
    test('sends the local date and the local time of the selected slot', async () => {
        renderPage();
        await selectSlot();

        fireEvent.click(screen.getByRole('button', { name: /confirm and pay securely/i }));

        await waitFor(() => expect(createAppointment).toHaveBeenCalledTimes(1));
        expect(createAppointment).toHaveBeenCalledWith({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
            idempotencyKey: 'mediMart-booking-abc',
        });
    });

    test('redirects to the checkout url the backend returned', async () => {
        renderPage();
        await selectSlot();

        fireEvent.click(screen.getByRole('button', { name: /confirm and pay securely/i }));

        await waitFor(() =>
            expect(window.location.assign).toHaveBeenCalledWith(
                'https://checkout.stripe.com/c/pay/cs_test_123'
            )
        );
    });

    test('prevents a duplicate submission while a booking is in flight', async () => {
        let resolveBooking;
        createAppointment.mockReturnValue(
            new Promise((resolve) => {
                resolveBooking = resolve;
            })
        );

        renderPage();
        await selectSlot();

        const confirm = screen.getByRole('button', { name: /confirm and pay securely/i });
        fireEvent.click(confirm);
        fireEvent.click(confirm);

        await waitFor(() => expect(createAppointment).toHaveBeenCalledTimes(1));

        await act(async () => {
            resolveBooking(booking);
        });
    });

    test('explains a slot that was taken in the meantime', async () => {
        createAppointment.mockRejectedValue({
            response: {
                status: 409,
                data: {
                    code: 'appointment/slot-not-available',
                    error: 'The requested time is not available for this doctor on that date.',
                },
            },
        });

        renderPage();
        await selectSlot();

        fireEvent.click(screen.getByRole('button', { name: /confirm and pay securely/i }));

        expect(
            await screen.findByText(
                'The requested time is not available for this doctor on that date.'
            )
        ).toBeInTheDocument();
        // The availability is refreshed, because the slot list on screen is
        // out of date.
        await waitFor(() =>
            expect(fetchDoctorAvailability).toHaveBeenCalledTimes(2)
        );
    });
});

describe('BookAppointment doctor profile', () => {
    test('shows the photograph and the consultation fee of the doctor', async () => {
        fetchDoctorProfile.mockResolvedValue({
            _id: 'doctor-1',
            name: 'Dr Jane Doe',
            image: 'https://cdn.example.test/doctor-1.jpg',
            consultationFee: 55.5,
        });

        renderPage();

        expect(await screen.findByAltText('Dr Jane Doe')).toHaveAttribute(
            'src',
            'https://cdn.example.test/doctor-1.jpg'
        );
        expect(screen.getByText('$55.50')).toBeInTheDocument();
    });

    test('falls back to the placeholder when the photograph cannot be loaded', async () => {
        fetchDoctorProfile.mockResolvedValue({
            _id: 'doctor-1',
            name: 'Dr Jane Doe',
            image: 'https://cdn.example.test/broken.jpg',
            consultationFee: 50,
        });

        renderPage();

        const photo = await screen.findByAltText('Dr Jane Doe');
        fireEvent.error(photo);

        await waitFor(() =>
            expect(photo).toHaveAttribute(
                'src',
                'https://via.placeholder.com/200?text=No+Image'
            )
        );
    });
});

describe('BookAppointment doctor availability', () => {
    test('shows the configured weekly schedule of the doctor', async () => {
        fetchDoctorProfile.mockResolvedValue({
            _id: 'doctor-1',
            name: 'Dr Jane Doe',
            specializations: 'Cardiology',
            consultationFee: 50,
            weeklyWorkingHours: [
                { day: 'Monday', start: '09:00', end: '17:00' },
                { day: 'Wednesday', start: '10:00', end: '14:00' },
            ],
            timeZone: 'Asia/Dhaka',
            slotDurationMinutes: 60,
        });

        renderPage();

        expect(await screen.findByText(/^Mon 09:00/)).toBeInTheDocument();
        expect(screen.getByText(/^Wed 10:00/)).toBeInTheDocument();
        expect(screen.getByText(/60 min slots/)).toBeInTheDocument();
    });

    test('falls back to the legacy availability list', async () => {
        fetchDoctorProfile.mockResolvedValue({
            _id: 'doctor-1',
            name: 'Dr Jane Doe',
            consultationFee: 50,
            availability: ['Monday'],
        });

        renderPage();

        expect(await screen.findByText('Mon')).toBeInTheDocument();
        expect(screen.queryByText('Not specified')).not.toBeInTheDocument();
    });

    test('shows “Not specified” when the doctor has no availability', async () => {
        fetchDoctorProfile.mockResolvedValue({
            _id: 'doctor-1',
            name: 'Dr Jane Doe',
            consultationFee: 50,
        });

        renderPage();

        expect(await screen.findByText('Not specified')).toBeInTheDocument();
    });
});

