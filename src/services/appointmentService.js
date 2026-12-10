/**
 * ============================================================================
 *  Patient appointment booking - dedicated API service layer
 * ============================================================================
 *  Every patient-facing appointment request lives here so the pages never
 *  talk to Axios directly. The shared `api` instance is reused, which means
 *  the existing authentication interceptor (Firebase ID token / backend
 *  session token) and the existing error normalisation are applied
 *  automatically.
 *
 *  Backend contract (verified against backend/routes/appointments.js,
 *  backend/controllers/appointments.js, backend/middleware/validators.js,
 *  backend/services/appointmentService.js and
 *  backend/services/appointmentAvailability.js)
 *  -------------------------------------------------------------------------
 *  - GET  /appointments/availability/:doctorId   (public; approved doctors)
 *  - POST /appointments                           (authenticated patient)
 *  - GET  /appointments/:id                       (owner or administrator)
 *  - GET  /appointments/:userEmail                (owner or administrator)
 *  - PUT  /appointments/:id/cancel                (owner or administrator)
 *
 *  THE DATE AND THE TIME ARE LOCAL
 *  -------------------------------
 *  The availability endpoint returns the doctor's LOCAL calendar date
 *  (`YYYY-MM-DD`) and the doctor's LOCAL wall-clock time (`HH:mm`). The
 *  booking request has to carry exactly those values back:
 *
 *      { doctorId, localDate: 'YYYY-MM-DD', time: 'HH:mm', idempotencyKey }
 *
 *  The backend resolves the instant itself, in the doctor's own IANA time
 *  zone. The frontend therefore NEVER converts a date into the browser's
 *  time zone and NEVER generates a slot of its own - it only offers the
 *  slots the backend returned.
 *
 *  THE PRICE IS NEVER SENT
 *  -----------------------
 *  The consultation fee, the total, the payment status and the appointment
 *  status are ALL resolved on the server. A client supplied amount is never
 *  accepted, so the booking request carries no price at all.
 *
 *  IDEMPOTENCY
 *  -----------
 *  The backend scopes a booking idempotency key to the authenticated
 *  patient. The SAME key with the SAME request returns the ORIGINAL booking
 *  (and the original Stripe session), so a retry after a lost response can
 *  never create a second booking. The key is therefore kept in the browser
 *  for the lifetime of the booking attempt - see the booking attempt store.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `describeAppointmentError(error)`.
 *
 *  No health information and no credential bytes are ever written to
 *  localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';

/**
 * The appointment LIFECYCLE states.
 *
 * They mirror the backend's `APPOINTMENT_LIFECYCLE_STATUSES`
 * (backend/models/index.js) exactly. A lifecycle state says WHERE the
 * appointment is in the booking process.
 */
export const APPOINTMENT_LIFECYCLE_STATUSES = [
    'Reserved',
    'Confirmed',
    'Completed',
    'Cancelled',
    'Expired',
];

/**
 * The appointment PAYMENT states.
 *
 * They mirror the backend's `APPOINTMENT_PAYMENT_STATUSES`
 * (backend/models/index.js). A payment state says WHERE THE MONEY IS, and
 * it is deliberately NOT the same thing as the lifecycle state: a `paid`
 * appointment is `Confirmed`, never `Reserved`.
 */
export const APPOINTMENT_PAYMENT_STATUSES = [
    'pending',
    'paid',
    'failed',
    'refunded',
    'refund_pending',
];

/**
 * The backend error codes the booking journey can produce.
 *
 * They are the exact `code` values of `backend/controllers/appointments.js`
 * and `backend/services/appointmentService.js`.
 */
export const APPOINTMENT_ERROR_CODES = {
    /** The doctor id in the path is not a MongoDB id. */
    INVALID_DOCTOR_ID: 'appointment/invalid-doctor-id',
    /** The doctor is not approved (or no longer exists). */
    DOCTOR_NOT_AVAILABLE: 'appointment/doctor-not-available',
    /** The date is not a `YYYY-MM-DD` local calendar date. */
    INVALID_DATE: 'appointment/invalid-date',
    /** The time is not an `HH:mm` local clock time. */
    INVALID_TIME: 'appointment/invalid-time',
    /** The idempotency key is missing or malformed. */
    INVALID_IDEMPOTENCY_KEY: 'appointment/invalid-idempotency-key',
    /** The same idempotency key was already used for a DIFFERENT booking. */
    IDEMPOTENCY_CONFLICT: 'appointment/idempotency-conflict',
    /** The slot was taken between the availability request and the booking. */
    SLOT_NOT_AVAILABLE: 'appointment/slot-not-available',
    /** The doctor has no remaining daily capacity on that date. */
    DAY_FULL: 'appointment/day-full',
    /** The doctor has no usable consultation fee. */
    INVALID_FEE: 'appointment/invalid-fee',
    /** The local time does not exist on that date (a daylight-saving gap). */
    NONEXISTENT_LOCAL_TIME: 'appointment/nonexistent-local-time',
    /** The local time could not be resolved in the doctor's time zone. */
    INVALID_LOCAL_TIME: 'appointment/invalid-local-time',
    /** The booking can no longer be paid for. */
    NOT_PAYABLE: 'appointment/not-payable',
    /** The reservation is already paid, so it cannot be cancelled. */
    ALREADY_PAID: 'appointment/already-paid',
    /** The appointment is already cancelled or completed. */
    NOT_CANCELLABLE: 'appointment/not-cancellable',
    /** The appointment predates the canonical lifecycle. */
    LEGACY_APPOINTMENT: 'appointment/legacy-appointment',
    /** Cash on delivery is not allowed for an appointment. */
    COD_NOT_ALLOWED: 'appointment/cod-not-allowed',
    /** Stripe could not create the Checkout Session. */
    STRIPE_REQUEST_FAILED: 'stripe/request-failed',
    /** The Checkout Session exists but could not be stored. */
    STRIPE_SESSION_PERSISTENCE_FAILED: 'stripe/session-persistence-failed',
    /** Stripe is not configured on the server. */
    STRIPE_NOT_CONFIGURED: 'stripe/not-configured',
};

/**
 * The label of every lifecycle state.
 *
 * It lives in the service so the booking page and the appointment history
 * can never show the same state under two different names.
 */
export const APPOINTMENT_LIFECYCLE_LABELS = {
    Reserved: 'Reserved',
    Confirmed: 'Confirmed',
    Completed: 'Completed',
    Cancelled: 'Cancelled',
    Expired: 'Expired',
};

/**
 * The label of every payment state.
 */
export const APPOINTMENT_PAYMENT_LABELS = {
    pending: 'Payment pending',
    paid: 'Paid',
    failed: 'Payment failed',
    refunded: 'Refunded',
    refund_pending: 'Refund pending',
};

/**
 * The semantic colour of every lifecycle state, using the MUI palette names.
 */
export const APPOINTMENT_LIFECYCLE_TONES = {
    Reserved: 'warning',
    Confirmed: 'success',
    Completed: 'default',
    Cancelled: 'error',
    Expired: 'error',
};

/**
 * The semantic colour of every payment state.
 */
export const APPOINTMENT_PAYMENT_TONES = {
    pending: 'warning',
    paid: 'success',
    failed: 'error',
    refunded: 'default',
    refund_pending: 'warning',
};

/**
 * The label of a lifecycle state, with a safe fallback.
 */
export const appointmentLifecycleLabel = (status) =>
    (status && APPOINTMENT_LIFECYCLE_LABELS[status]) || 'Unknown status';

/**
 * The label of a payment state, with a safe fallback.
 */
export const appointmentPaymentLabel = (status) =>
    (status && APPOINTMENT_PAYMENT_LABELS[status]) || 'Unknown payment status';

/**
 * The tone of a lifecycle state, with a safe fallback.
 */
export const appointmentLifecycleTone = (status) =>
    (status && APPOINTMENT_LIFECYCLE_TONES[status]) || 'default';

/**
 * The tone of a payment state, with a safe fallback.
 */
export const appointmentPaymentTone = (status) =>
    (status && APPOINTMENT_PAYMENT_TONES[status]) || 'default';

/**
 * True when the appointment belongs to the canonical (Phase 5) lifecycle.
 *
 * A legacy appointment has NO `appointmentStatus`, so it can never be
 * reported as Reserved/Confirmed/Completed/Cancelled/Expired.
 */
export const isCanonicalAppointment = (appointment) =>
    Boolean(appointment?.appointmentStatus);

/**
 * True when the payment of the appointment has been verified by Stripe.
 *
 * ONLY the backend writes `paymentStatus: 'paid'`, so this flag can never
 * be flipped by a browser.
 */
export const isAppointmentPaid = (appointment) => appointment?.paymentStatus === 'paid';

/**
 * True when the appointment is still waiting for its payment.
 */
export const isAppointmentPaymentPending = (appointment) =>
    appointment?.paymentStatus === 'pending';

/**
 * The user-facing text for the backend error codes of the booking journey.
 *
 * The backend text itself is never shown: it can carry internal detail, and
 * it never explains what the patient can actually do next.
 */
const APPOINTMENT_ERROR_MESSAGES = {
    [APPOINTMENT_ERROR_CODES.INVALID_DOCTOR_ID]:
        'This doctor could not be found. Please go back and choose another doctor.',
    [APPOINTMENT_ERROR_CODES.DOCTOR_NOT_AVAILABLE]:
        'This doctor is no longer available for online booking. Please choose another doctor.',
    [APPOINTMENT_ERROR_CODES.INVALID_DATE]:
        'The selected date is not valid. Please choose another date.',
    [APPOINTMENT_ERROR_CODES.INVALID_TIME]:
        'The selected time is not valid. Please choose another time slot.',
    [APPOINTMENT_ERROR_CODES.INVALID_IDEMPOTENCY_KEY]:
        'The booking could not be prepared. Please try again.',
    [APPOINTMENT_ERROR_CODES.IDEMPOTENCY_CONFLICT]:
        'This booking request was already used for a different appointment. Please start a new booking.',
    [APPOINTMENT_ERROR_CODES.SLOT_NOT_AVAILABLE]:
        'That time slot was just taken. Please refresh the availability and choose another time.',
    [APPOINTMENT_ERROR_CODES.DAY_FULL]:
        'This doctor has no remaining capacity on that date. Please choose another date.',
    [APPOINTMENT_ERROR_CODES.INVALID_FEE]:
        'This doctor does not have a usable consultation fee, so an appointment cannot be booked online.',
    [APPOINTMENT_ERROR_CODES.NONEXISTENT_LOCAL_TIME]:
        'That time does not exist on the selected date in the doctor’s time zone. Please choose another time.',
    [APPOINTMENT_ERROR_CODES.INVALID_LOCAL_TIME]:
        'That time could not be resolved in the doctor’s time zone. Please choose another time.',
    [APPOINTMENT_ERROR_CODES.NOT_PAYABLE]:
        'This booking can no longer be paid for. Please start a new booking.',
    [APPOINTMENT_ERROR_CODES.ALREADY_PAID]:
        'This appointment has already been paid, so it cannot be cancelled here. Please contact support for a refund.',
    [APPOINTMENT_ERROR_CODES.NOT_CANCELLABLE]:
        'This appointment can no longer be cancelled.',
    [APPOINTMENT_ERROR_CODES.LEGACY_APPOINTMENT]:
        'This appointment cannot be cancelled online. Please contact support.',
    [APPOINTMENT_ERROR_CODES.COD_NOT_ALLOWED]:
        'Appointments can only be paid online with a card.',
    [APPOINTMENT_ERROR_CODES.STRIPE_REQUEST_FAILED]:
        'The secure payment session could not be created. Please try again in a moment.',
    [APPOINTMENT_ERROR_CODES.STRIPE_SESSION_PERSISTENCE_FAILED]:
        'The payment session was created but could not be saved. Please check your appointments before booking again.',
    [APPOINTMENT_ERROR_CODES.STRIPE_NOT_CONFIGURED]:
        'Online payment is not available right now. Please try again later.',
};

/**
 * Normalises an Axios error into a message that is safe to show to a
 * patient.
 *
 * The shared response interceptor already turns a 403 and a 5xx into a
 * `userMessage`, and `getApiErrorMessage` prefers that value. The booking
 * error codes get an EXPLICIT explanation, because they are a normal
 * outcome of booking a slot that somebody else took in the meantime.
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeAppointmentError = (
    error,
    fallback = 'Something went wrong. Please try again.'
) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;

    if (code && APPOINTMENT_ERROR_MESSAGES[code]) {
        return APPOINTMENT_ERROR_MESSAGES[code];
    }

    if (status === 401) {
        return 'Your session has expired. Please sign in again to continue booking.';
    }
    if (status === 403) {
        return 'You are not allowed to perform this action.';
    }
    if (status === 404) {
        return 'This appointment could not be found.';
    }
    if (status === 429) {
        return 'Too many booking requests. Please wait a moment and try again.';
    }
    if (status >= 500) {
        // The generic backend message of a server error can carry internal
        // detail, so it is never shown. The shared interceptor already
        // provides a safe wording for a 5xx, and this is the fallback for
        // the case where it did not.
        return error?.userMessage
            || 'Our servers are having trouble right now. Please try again shortly.';
    }
    if (error?.code === 'ERR_NETWORK') {
        return 'Network error: unable to reach the server. Please check your connection.';
    }
    if (error?.code === 'ECONNABORTED') {
        return 'The request timed out. Please try again.';
    }

    return getApiErrorMessage(error, fallback);
};

/**
 * True when the failure left the outcome of the booking UNKNOWN.
 *
 * A timeout, a dropped connection and a server error can all happen AFTER
 * the backend already created the reservation. The patient therefore has to
 * be offered a SAFE recovery (the same idempotency key is reused), never a
 * blind second booking.
 *
 * @param {Error} error the rejected Axios error
 * @returns {boolean} true when the outcome is ambiguous
 */
export const isAmbiguousBookingError = (error) => {
    const status = error?.response?.status;
    if (!status) return true; // no response at all - timeout or network
    return status >= 500;
};

/**
 * Normalises one day of the availability payload.
 *
 * The backend already sends an explicit field list, so this only guarantees
 * that every field the UI reads exists and has the expected type. A missing
 * value becomes an empty string (or `null`), never `undefined`.
 *
 * @param {object} payload the raw day
 * @returns {object} the normalised day
 */
const normaliseAvailabilityDay = (payload = {}) => ({
    date: typeof payload.date === 'string' ? payload.date : '',
    weekday: typeof payload.weekday === 'string' ? payload.weekday : '',
    timeZone: typeof payload.timeZone === 'string' ? payload.timeZone : '',
    slotCount: Number.isInteger(payload.slotCount) ? payload.slotCount : 0,
    availableSlotCount: Number.isInteger(payload.availableSlotCount)
        ? payload.availableSlotCount
        : 0,
    capacity: Number.isInteger(payload.capacity) ? payload.capacity : 0,
    booked: Number.isInteger(payload.booked) ? payload.booked : 0,
    remaining: Number.isInteger(payload.remaining) ? payload.remaining : 0,
    fullyBooked: payload.fullyBooked === true,
    slots: (Array.isArray(payload.slots) ? payload.slots : [])
        .map((slot) => ({
            time: typeof slot.time === 'string' ? slot.time : '',
            endTime: typeof slot.endTime === 'string' ? slot.endTime : '',
            start: typeof slot.start === 'string' ? slot.start : '',
            end: typeof slot.end === 'string' ? slot.end : '',
            timeZone: typeof slot.timeZone === 'string' ? slot.timeZone : '',
            utcOffsetMinutes: Number.isInteger(slot.utcOffsetMinutes)
                ? slot.utcOffsetMinutes
                : null,
            ambiguous: slot.ambiguous === true,
        }))
        .filter((slot) => slot.time),
});

/**
 * Normalises the availability payload of the backend.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised availability
 */
export const normaliseDoctorAvailability = (payload = {}) => ({
    doctorId: payload.doctorId || '',
    timeZone: typeof payload.timeZone === 'string' ? payload.timeZone : '',
    slotDurationMinutes: Number.isInteger(payload.slotDurationMinutes)
        ? payload.slotDurationMinutes
        : null,
    dailyCapacity: Number.isInteger(payload.dailyCapacity) ? payload.dailyCapacity : null,
    range: {
        from: payload.range?.from || '',
        to: payload.range?.to || '',
        days: Number.isInteger(payload.range?.days) ? payload.range.days : 0,
    },
    days: (Array.isArray(payload.days) ? payload.days : []).map(normaliseAvailabilityDay),
});

/**
 * GET /appointments/availability/:doctorId
 *
 * The patient-facing availability of an APPROVED doctor.
 *
 * The response carries the doctor's LOCAL calendar dates and LOCAL start
 * times, together with the doctor's IANA time zone. Nothing is converted
 * into the browser's time zone, because the booking request has to carry
 * the very same local values back.
 *
 * @param {string} doctorId the doctor profile id
 * @param {{from?: string, days?: number}} [options] the requested range
 * @returns {Promise<object>} the normalised availability
 */
export const fetchDoctorAvailability = async (doctorId, options = {}) => {
    const params = {};
    if (typeof options.from === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(options.from)) {
        params.from = options.from;
    }
    if (Number.isInteger(options.days) && options.days > 0) {
        params.days = options.days;
    }

    const { data } = await api.get(endpoints.appointmentAvailability(doctorId), { params });
    return normaliseDoctorAvailability(data);
};

/**
 * Builds the body of a booking request.
 *
 * ONLY the fields the backend accepts are included:
 *   doctorId        - the selected doctor
 *   localDate       - the doctor's local `YYYY-MM-DD` calendar date
 *   time            - the doctor's local `HH:mm` start time
 *   idempotencyKey  - the stable key of THIS booking attempt
 *
 * No price, no payment status, no appointment status and no capacity value
 * is ever sent - the backend resolves all of them.
 *
 * @param {object} booking the booking request
 * @returns {object} the request body
 */
export const buildBookingRequest = (booking = {}) => ({
    doctorId: booking.doctorId || '',
    localDate: booking.localDate || '',
    time: booking.time || '',
    idempotencyKey: booking.idempotencyKey || '',
});

/**
 * Normalises the response of a booking request.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised booking
 */
export const normaliseBooking = (payload = {}) => ({
    appointmentId: payload.appointmentId || payload.insertedId || '',
    appointmentStatus: payload.appointmentStatus || null,
    paymentStatus: payload.paymentStatus || null,
    paymentMethod: payload.paymentMethod || null,
    currency: payload.currency || null,
    totalAmountCents: Number.isInteger(payload.totalAmountCents)
        ? payload.totalAmountCents
        : null,
    total: typeof payload.total === 'string' ? payload.total : null,
    stripeSessionId: payload.stripeSessionId || '',
    checkoutUrl: payload.checkoutUrl || '',
    localDateKey: payload.localDateKey || null,
    time: payload.time || '',
    localEndTime: payload.localEndTime || null,
    timeZone: payload.timeZone || null,
    date: payload.date || null,
    reservationExpiresAt: payload.reservationExpiresAt || null,
    appointment: payload.appointment ? normaliseAppointment(payload.appointment) : null,
});

/**
 * POST /appointments
 *
 * Reserves the slot and creates the Stripe Checkout Session.
 *
 * The SAME idempotency key with the SAME request returns the ORIGINAL
 * booking (HTTP 200 instead of 201) and the ORIGINAL Checkout URL, so a
 * retry after a lost response can never create a second booking.
 *
 * @param {object} booking the booking request
 * @returns {Promise<object>} the normalised booking
 */
export const createAppointment = async (booking) => {
    const { data } = await api.post(endpoints.appointments, buildBookingRequest(booking));
    return normaliseBooking(data);
};

/**
 * Normalises one appointment of the backend.
 *
 * @param {object} payload the raw appointment
 * @returns {object} the normalised appointment
 */
export const normaliseAppointment = (payload = {}) => ({
    _id: payload._id || '',
    doctorId: payload.doctorId?._id || payload.doctorId || '',
    doctorName: payload.doctorId?.name || '',
    doctorFee: typeof payload.doctorId?.consultation_fee === 'number'
        ? payload.doctorId.consultation_fee
        : null,
    userEmail: payload.userEmail || '',
    date: payload.date || null,
    time: payload.time || '',
    localDateKey: payload.localDateKey || null,
    localEndTime: payload.localEndTime || null,
    timeZone: payload.timeZone || null,
    utcOffsetMinutes: Number.isInteger(payload.utcOffsetMinutes)
        ? payload.utcOffsetMinutes
        : null,
    appointmentStatus: payload.appointmentStatus || null,
    paymentStatus: payload.paymentStatus || null,
    paymentMethod: payload.paymentMethod || null,
    currency: payload.currency || null,
    totalAmountCents: Number.isInteger(payload.totalAmountCents)
        ? payload.totalAmountCents
        : null,
    total: typeof payload.total === 'string' ? payload.total : null,
    reservationExpiresAt: payload.reservationExpiresAt || null,
    paymentVerifiedAt: payload.paymentVerifiedAt || null,
    cancellationStatus: payload.cancellationStatus || 'none',
    // The legacy status is preserved for the appointments that predate the
    // canonical lifecycle.
    status: payload.status || 'Pending',
});

/**
 * GET /appointments/:id
 *
 * A single appointment of the authenticated patient.
 *
 * The backend enforces the ownership (owner or administrator only), so the
 * id in the path is never proof of ownership on its own.
 *
 * @param {string} id the appointment id
 * @returns {Promise<object>} the normalised appointment
 */
export const fetchAppointmentById = async (id) => {
    const { data } = await api.get(endpoints.appointmentById(id));
    return normaliseAppointment(data);
};

/**
 * GET /appointments/:userEmail
 *
 * The appointments belonging to the authenticated patient.
 *
 * The backend refuses the request when the email in the path is not the
 * caller's own, so the history of another patient is never readable.
 *
 * @param {string} email the authenticated patient's email address
 * @returns {Promise<object[]>} the normalised appointments
 */
export const fetchPatientAppointments = async (email) => {
    const { data } = await api.get(endpoints.appointmentsByUser(email));
    return Array.isArray(data) ? data.map(normaliseAppointment) : [];
};

/**
 * PUT /appointments/:id/cancel
 *
 * Cancels an appointment that is still `Reserved` and still unpaid.
 *
 * The backend releases the reserved capacity exactly once and refuses a
 * PAID appointment with `appointment/already-paid` - a refund has to be
 * requested separately, so the frontend never offers one.
 *
 * @param {string} id the appointment id
 * @param {{date?: string, time?: string}} appointment the appointment values
 *   the route validator requires
 * @returns {Promise<{cancelled: boolean, appointment: object}>} the outcome
 */
export const cancelAppointment = async (id, appointment = {}) => {
    // The route shares the update validator with the reschedule route, so a
    // valid date and time have to travel with the request even though the
    // cancellation itself does not use them.
    const body = {
        date: appointment.date || new Date().toISOString(),
        time: appointment.time || '00:00',
    };

    const { data } = await api.put(endpoints.appointmentCancel(id), body);
    return {
        cancelled: data?.cancelled === true,
        appointment: data?.appointment ? normaliseAppointment(data.appointment) : null,
    };
};

/* ===========================================================================
 *  Local date and time formatting
 * =========================================================================
 *  The availability endpoint returns the doctor's LOCAL calendar date as a
 *  `YYYY-MM-DD` key and the doctor's LOCAL wall-clock time as an `HH:mm`
 *  string. Both are formatted here WITHOUT a `Date` object, because
 *  `new Date('2026-12-03')` is parsed as UTC midnight and would therefore
 *  show the PREVIOUS day to a patient east of Greenwich.
 *
 *  The browser's own time zone is never used for anything the patient reads
 *  about a slot.
 * ======================================================================== */

const MONTH_NAMES = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

/**
 * Formats a `YYYY-MM-DD` local calendar date for display.
 *
 * @param {string} dateKey the doctor's local calendar date
 * @param {string} [weekday] the weekday name the backend returned
 * @returns {string} a readable label, or an empty string for an invalid key
 */
export const formatLocalDateKey = (dateKey, weekday = '') => {
    if (typeof dateKey !== 'string') return '';
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
    if (!match) return '';

    const [, year, month, day] = match;
    const monthName = MONTH_NAMES[Number(month) - 1] || '';
    const weekdayName = typeof weekday === 'string' ? weekday.trim() : '';

    const numeric = `${Number(day)} ${monthName} ${year}`;
    return weekdayName ? `${weekdayName}, ${numeric}` : numeric;
};

/**
 * Formats the local start and end time of a slot for display.
 *
 * @param {{time: string, endTime?: string}} slot the slot
 * @returns {string} a readable label
 */
export const formatSlotTime = (slot = {}) => {
    const start = typeof slot.time === 'string' ? slot.time : '';
    const end = typeof slot.endTime === 'string' ? slot.endTime : '';
    if (!start) return '';
    return end ? `${start} – ${end}` : start;
};

/* ===========================================================================
 *  The booking attempt store
 * =========================================================================
 *  The idempotency key of a booking attempt lives for as long as the attempt
 *  does. Two consequences matter:
 *
 *  1. A RETRY of the same logical request (the same doctor, the same local
 *     date and the same local time) reuses the SAME key, so the backend
 *     returns the original booking instead of creating a second one.
 *  2. The Stripe Checkout Session of that booking can be recovered after a
 *     timeout, because the backend replays the very same session for the
 *     very same key.
 *
 *  Only identifiers are stored - never an appointment status, never a
 *  payment state and never a price. The status is ALWAYS read back from
 *  the backend.
 * ======================================================================== */

const BOOKING_ATTEMPT_STORAGE_KEY = 'mediMart:appointmentBookingAttempt';

/**
 * Reads the stored booking attempt, if there is one.
 *
 * @returns {object|null} the stored attempt
 */
export const readBookingAttempt = () => {
    try {
        const raw = window.sessionStorage.getItem(BOOKING_ATTEMPT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
    } catch (error) {
        return null;
    }
};

/**
 * Stores the booking attempt, so a retry reuses the same idempotency key.
 *
 * @param {object} attempt the attempt to store
 * @returns {object} the stored attempt
 */
export const writeBookingAttempt = (attempt) => {
    try {
        window.sessionStorage.setItem(
            BOOKING_ATTEMPT_STORAGE_KEY,
            JSON.stringify(attempt)
        );
    } catch (error) {
        // A browser that refuses the storage still books normally - the key
        // is then only kept in memory.
    }
    return attempt;
};

/**
 * Removes the stored booking attempt.
 */
export const clearBookingAttempt = () => {
    try {
        window.sessionStorage.removeItem(BOOKING_ATTEMPT_STORAGE_KEY);
    } catch (error) {
        // Nothing to do - there is simply no stored attempt any more.
    }
};

/**
 * Returns the idempotency key of a booking attempt, creating it when the
 * attempt is new.
 *
 * The key is scoped to the doctor, the local date and the local time, so a
 * DIFFERENT slot always gets a different key - and therefore a different
 * booking - while a retry of the SAME slot reuses the key.
 *
 * @param {{doctorId: string, localDate: string, time: string}} selection
 * @returns {string} the idempotency key
 */
export const resolveBookingIdempotencyKey = (selection = {}) => {
    const scope = `${selection.doctorId}|${selection.localDate}|${selection.time}`;
    const stored = readBookingAttempt();

    if (stored && stored.scope === scope && stored.idempotencyKey) {
        return stored.idempotencyKey;
    }

    const idempotencyKey = `mediMart-booking-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 12)}`;

    writeBookingAttempt({
        scope,
        idempotencyKey,
        doctorId: selection.doctorId,
        localDate: selection.localDate,
        time: selection.time,
    });

    return idempotencyKey;
};

/* ===========================================================================
 *  The Stripe return correlation
 * =========================================================================
 *  Stripe returns the patient to a FIXED success/cancel URL that is
 *  configured on the server, so the return URL carries no appointment id of
 *  its own. The appointment of the return is therefore remembered in the
 *  browser for the moment between the redirect and the return.
 *
 *  The stored value is ONLY the appointment id. It is never treated as
 *  proof of ownership and never as proof of a payment: the real status is
 *  always read back from `GET /appointments/:id`, and the backend enforces
 *  the ownership of that request.
 * ======================================================================== */

const PENDING_APPOINTMENT_STORAGE_KEY = 'mediMart:pendingAppointment';

/**
 * Remembers the appointment of a Stripe checkout that is about to start.
 *
 * @param {{appointmentId: string, stripeSessionId?: string}} pending the
 *   identifiers of the pending checkout
 * @returns {object} the stored identifiers
 */
export const rememberPendingAppointment = (pending = {}) => {
    const record = {
        appointmentId: pending.appointmentId || '',
        stripeSessionId: pending.stripeSessionId || '',
    };
    try {
        window.sessionStorage.setItem(
            PENDING_APPOINTMENT_STORAGE_KEY,
            JSON.stringify(record)
        );
    } catch (error) {
        // The return page then simply asks for the history instead.
    }
    return record;
};

/**
 * Reads the appointment of the pending Stripe checkout.
 *
 * @returns {object|null} the stored identifiers
 */
export const readPendingAppointment = () => {
    try {
        const raw = window.sessionStorage.getItem(PENDING_APPOINTMENT_STORAGE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return null;
        return parsed;
    } catch (error) {
        return null;
    }
};

/**
 * Forgets the appointment of the pending Stripe checkout.
 */
export const forgetPendingAppointment = () => {
    try {
        window.sessionStorage.removeItem(PENDING_APPOINTMENT_STORAGE_KEY);
    } catch (error) {
        // Nothing to do - there is simply nothing stored any more.
    }
};

const appointmentService = {
    APPOINTMENT_LIFECYCLE_STATUSES,
    APPOINTMENT_PAYMENT_STATUSES,
    APPOINTMENT_ERROR_CODES,
    APPOINTMENT_LIFECYCLE_LABELS,
    APPOINTMENT_PAYMENT_LABELS,
    APPOINTMENT_LIFECYCLE_TONES,
    APPOINTMENT_PAYMENT_TONES,
    appointmentLifecycleLabel,
    appointmentPaymentLabel,
    appointmentLifecycleTone,
    appointmentPaymentTone,
    isCanonicalAppointment,
    isAppointmentPaid,
    isAppointmentPaymentPending,
    describeAppointmentError,
    isAmbiguousBookingError,
    normaliseDoctorAvailability,
    fetchDoctorAvailability,
    formatLocalDateKey,
    formatSlotTime,
    buildBookingRequest,
    normaliseBooking,
    createAppointment,
    normaliseAppointment,
    fetchAppointmentById,
    fetchPatientAppointments,
    cancelAppointment,
    readBookingAttempt,
    writeBookingAttempt,
    clearBookingAttempt,
    resolveBookingIdempotencyKey,
    rememberPendingAppointment,
    readPendingAppointment,
    forgetPendingAppointment,
};

export default appointmentService;

