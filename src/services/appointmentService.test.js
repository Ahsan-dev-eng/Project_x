/**
 * Tests for the patient appointment service layer.
 *
 * Only the HTTP layer is mocked, so the REAL payload building, the REAL
 * normalisation and the REAL error handling are exercised. The tests
 * therefore assert the exact request the backend receives.
 */
import api from './api';
import endpoints from './endpoints';
import {
    appointmentPaymentLabel,
    appointmentPaymentTone,
    buildBookingRequest,
    cancelAppointment,
    createAppointment,
    describeAppointmentError,
    fetchAppointmentById,
    fetchDoctorAvailability,
    fetchPatientAppointments,
    isAmbiguousBookingError,
    resolveBookingIdempotencyKey,
} from './appointmentService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

/** The availability the backend returns for an approved doctor. */
const availabilityPayload = {
    doctorId: 'doctor-1',
    timeZone: 'Asia/Dhaka',
    slotDurationMinutes: 60,
    dailyCapacity: 20,
    range: { from: '2026-12-01', to: '2026-12-30', days: 30 },
    days: [
        {
            date: '2026-12-01',
            weekday: 'Tuesday',
            timeZone: 'Asia/Dhaka',
            slotCount: 2,
            availableSlotCount: 1,
            capacity: 20,
            booked: 19,
            remaining: 1,
            fullyBooked: false,
            slots: [
                {
                    time: '09:00',
                    endTime: '10:00',
                    start: '2026-12-01T03:00:00.000Z',
                    end: '2026-12-01T04:00:00.000Z',
                    timeZone: 'Asia/Dhaka',
                    utcOffsetMinutes: 360,
                    ambiguous: false,
                },
            ],
        },
        {
            date: '2026-12-02',
            weekday: 'Wednesday',
            timeZone: 'Asia/Dhaka',
            slotCount: 2,
            availableSlotCount: 0,
            capacity: 20,
            booked: 20,
            remaining: 0,
            fullyBooked: true,
            slots: [],
        },
    ],
};

/** The booking response of the backend. */
const bookingPayload = {
    insertedId: 'appointment-1',
    appointmentId: 'appointment-1',
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    paymentMethod: 'stripe',
    currency: 'usd',
    totalAmountCents: 5000,
    total: '50.00',
    stripeSessionId: 'cs_test_123',
    checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_test_123',
    localDateKey: '2026-12-01',
    time: '09:00',
    localEndTime: '10:00',
    timeZone: 'Asia/Dhaka',
    date: '2026-12-01T03:00:00.000Z',
    reservationExpiresAt: '2026-12-01T03:30:00.000Z',
};

beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
});

describe('appointment endpoints', () => {
    test('the appointment routes are registered', () => {
        expect(endpoints.appointmentAvailability('doctor-1')).toBe(
            '/appointments/availability/doctor-1'
        );
        expect(endpoints.appointmentCancel('appointment-1')).toBe(
            '/appointments/appointment-1/cancel'
        );
    });
});

describe('fetchDoctorAvailability', () => {
    test('reads the availability of the doctor from the real route', async () => {
        api.get.mockResolvedValue({ data: availabilityPayload });

        const result = await fetchDoctorAvailability('doctor-1', { days: 30 });

        expect(api.get).toHaveBeenCalledWith('/appointments/availability/doctor-1', {
            params: { days: 30 },
        });
        expect(result.timeZone).toBe('Asia/Dhaka');
        expect(result.days).toHaveLength(2);
        expect(result.days[0].slots[0].time).toBe('09:00');
        // The fully booked day carries no slot at all.
        expect(result.days[1].availableSlotCount).toBe(0);
        expect(result.days[1].slots).toHaveLength(0);
    });
});

describe('createAppointment', () => {
    test('sends the doctor, the LOCAL date, the LOCAL time and the idempotency key', async () => {
        api.post.mockResolvedValue({ data: bookingPayload });

        await createAppointment({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
            idempotencyKey: 'mediMart-booking-abc',
        });

        expect(api.post).toHaveBeenCalledWith('/appointments', {
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
            idempotencyKey: 'mediMart-booking-abc',
        });
    });

    test('never sends a price, a payment state or an appointment state', () => {
        const body = buildBookingRequest({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
            idempotencyKey: 'mediMart-booking-abc',
            total: '50.00',
            paymentStatus: 'paid',
            appointmentStatus: 'Confirmed',
        });

        expect(Object.keys(body).sort()).toEqual([
            'doctorId',
            'idempotencyKey',
            'localDate',
            'time',
        ]);
    });

    test('returns the checkout url the backend sent', async () => {
        api.post.mockResolvedValue({ data: bookingPayload });

        const result = await createAppointment({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
            idempotencyKey: 'mediMart-booking-abc',
        });

        expect(result.checkoutUrl).toBe('https://checkout.stripe.com/c/pay/cs_test_123');
        expect(result.appointmentId).toBe('appointment-1');
        expect(result.paymentStatus).toBe('pending');
        expect(result.appointmentStatus).toBe('Reserved');
    });
});

describe('resolveBookingIdempotencyKey', () => {
    test('reuses the key of a retry of the SAME request', () => {
        const selection = { doctorId: 'doctor-1', localDate: '2026-12-01', time: '09:00' };

        const first = resolveBookingIdempotencyKey(selection);
        const second = resolveBookingIdempotencyKey(selection);

        expect(second).toBe(first);
    });

    test('uses a different key for a DIFFERENT slot', () => {
        const first = resolveBookingIdempotencyKey({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '09:00',
        });
        const second = resolveBookingIdempotencyKey({
            doctorId: 'doctor-1',
            localDate: '2026-12-01',
            time: '10:00',
        });

        expect(second).not.toBe(first);
    });
});

describe('appointment status reads', () => {
    test('reads a single appointment from the real route', async () => {
        api.get.mockResolvedValue({
            data: {
                _id: 'appointment-1',
                doctorId: 'doctor-1',
                appointmentStatus: 'Confirmed',
                paymentStatus: 'paid',
                localDateKey: '2026-12-01',
                time: '09:00',
                timeZone: 'Asia/Dhaka',
            },
        });

        const result = await fetchAppointmentById('appointment-1');

        expect(api.get).toHaveBeenCalledWith('/appointments/appointment-1');
        expect(result.appointmentStatus).toBe('Confirmed');
        expect(result.paymentStatus).toBe('paid');
    });

    test('reads the history of the patient from the real route', async () => {
        api.get.mockResolvedValue({ data: [{ _id: 'appointment-1' }] });

        const result = await fetchPatientAppointments('patient@example.com');

        expect(api.get).toHaveBeenCalledWith('/appointments/patient@example.com');
        expect(result).toHaveLength(1);
    });
});

describe('the appointment payment labels', () => {
    test('names every payment state the backend can store', () => {
        expect(appointmentPaymentLabel('pending')).toBe('Payment pending');
        expect(appointmentPaymentLabel('paid')).toBe('Paid');
        expect(appointmentPaymentLabel('failed')).toBe('Payment failed');
        expect(appointmentPaymentLabel('refunded')).toBe('Refunded');
        expect(appointmentPaymentLabel('refund_pending')).toBe('Refund pending');
    });

    test('never calls an unknown payment state paid', () => {
        expect(appointmentPaymentLabel(null)).toBe('Unknown payment status');
        expect(appointmentPaymentLabel(undefined)).toBe('Unknown payment status');
        expect(appointmentPaymentLabel('')).toBe('Unknown payment status');
        expect(appointmentPaymentLabel('something-else')).toBe('Unknown payment status');
    });

    test('colours the payment state', () => {
        expect(appointmentPaymentTone('pending')).toBe('warning');
        expect(appointmentPaymentTone('paid')).toBe('success');
        expect(appointmentPaymentTone('failed')).toBe('error');
        expect(appointmentPaymentTone('refunded')).toBe('default');
        expect(appointmentPaymentTone('refund_pending')).toBe('warning');
        expect(appointmentPaymentTone(null)).toBe('default');
    });
});

describe('cancelAppointment', () => {
    test('sends the date and time the cancel route validates', async () => {
        api.put.mockResolvedValue({
            data: { cancelled: true, appointment: { _id: 'appointment-1' } },
        });

        const result = await cancelAppointment('appointment-1', {
            date: '2026-12-01T03:00:00.000Z',
            time: '09:00',
        });

        expect(api.put).toHaveBeenCalledWith('/appointments/appointment-1/cancel', {
            date: '2026-12-01T03:00:00.000Z',
            time: '09:00',
        });
        expect(result.cancelled).toBe(true);
    });
});

describe('describeAppointmentError', () => {
    test('explains a slot that was taken in the meantime', () => {
        const message = describeAppointmentError({
            response: {
                status: 409,
                data: { code: 'appointment/slot-not-available' },
            },
        });

        expect(message).toMatch(/just taken/i);
    });

    test('explains a full day', () => {
        const message = describeAppointmentError({
            response: { status: 409, data: { code: 'appointment/day-full' } },
        });

        expect(message).toMatch(/capacity/i);
    });

    test('explains a doctor that is no longer bookable', () => {
        const message = describeAppointmentError({
            response: { status: 404, data: { code: 'appointment/doctor-not-available' } },
        });

        expect(message).toMatch(/no longer available/i);
    });

    test('never leaks the raw backend message of a server error', () => {
        const message = describeAppointmentError({
            response: { status: 500, data: { error: 'Error creating appointment' } },
        });

        expect(message).not.toContain('Error creating appointment');
    });
});

describe('isAmbiguousBookingError', () => {
    test('a timeout leaves the outcome unknown', () => {
        expect(isAmbiguousBookingError({ code: 'ECONNABORTED' })).toBe(true);
    });

    test('a server error leaves the outcome unknown', () => {
        expect(isAmbiguousBookingError({ response: { status: 503 } })).toBe(true);
    });

    test('a slot conflict is a definite answer', () => {
        expect(
            isAmbiguousBookingError({
                response: { status: 409, data: { code: 'appointment/slot-not-available' } },
            })
        ).toBe(false);
    });
});

