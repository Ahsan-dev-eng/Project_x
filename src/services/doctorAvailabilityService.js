/**
 * ============================================================================
 *  Doctor availability — dedicated API service layer
 * ============================================================================
 *  Every Doctor Dashboard availability request lives here so the page never
 *  talks to Axios directly. The shared `api` instance is reused, which means
 *  the existing authentication interceptor (Firebase ID token / backend session
 *  token) and the existing error normalisation are applied automatically.
 *
 *  Backend contract (verified against backend/routes/doctors.js,
 *  backend/controllers/doctorAvailability.js, backend/middleware/validators.js
 *  and backend/services/appointmentAvailability.js)
 *  -------------------------------------------------------------------------
 *  - GET /doctor/availability   (approved doctor only)
 *  - PUT /doctor/availability   (approved doctor only)
 *
 *  GET response
 *  {
 *    timeZone: 'Asia/Dhaka',
 *    weeklyWorkingHours: [ { day: 'Monday', start: '09:00', end: '17:00' } ],
 *    slotDurationMinutes: 60,
 *    dailyCapacity: 20,
 *    availability: [ 'Monday' ],                       // legacy weekday names
 *    workingHours: { start: '09:00', end: '17:00' }    // legacy single range
 *  }
 *
 *  PUT request body — ONLY these four fields are accepted. The backend
 *  REJECTS any other field with 400 `appointment/unexpected-field`, so the
 *  service builds the body itself and never forwards unknown keys.
 *  {
 *    timeZone: 'Asia/Dhaka',
 *    weeklyWorkingHours: [ { day: 'Monday', start: '09:00', end: '17:00' } ],
 *    slotDurationMinutes: 60,
 *    dailyCapacity: 20
 *  }
 *
 *  HOW A CLOSED DAY IS REPRESENTED
 *  --------------------------------
 *  The backend has NO `closedDays` list. A weekday is closed simply because
 *  there is NO `weeklyWorkingHours` entry for it. The frontend therefore
 *  sends one entry per ENABLED weekday and omits the closed ones entirely.
 *
 *  The backend also supports SEVERAL intervals on the same weekday, so the
 *  service preserves every interval it is given and never collapses them.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `describeDoctorAvailabilityError(error)`.
 *
 *  No health information and no credential bytes are ever written to
 *  localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import {
    DOCTOR_AVAILABILITY_DEFAULT_DAILY_CAPACITY,
    DOCTOR_AVAILABILITY_DEFAULT_SLOT_DURATION,
    DOCTOR_AVAILABILITY_DEFAULT_TIME_ZONE,
    DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY,
    DOCTOR_AVAILABILITY_SLOT_DURATIONS,
    DOCTOR_AVAILABILITY_WEEKDAYS,
    isValidIanaTimeZone,
} from '../validation/schemas';

/**
 * The error codes the backend answers an availability update with.
 *
 * They are the exact `code` values of `backend/controllers/doctorAvailability.js`
 * and `backend/middleware/validators.js`.
 */
export const DOCTOR_AVAILABILITY_ERROR_CODES = {
    /** The time zone is not a valid IANA identifier. */
    INVALID_TIME_ZONE: 'appointment/invalid-time-zone',
    /** A working-hour interval is malformed (weekday, clock time or order). */
    INVALID_WORKING_HOURS: 'appointment/invalid-working-hours',
    /** Two working-hour intervals of the same day overlap. */
    OVERLAPPING_WORKING_HOURS: 'appointment/overlapping-working-hours',
    /** The slot duration is not one the backend supports. */
    INVALID_SLOT_DURATION: 'appointment/invalid-slot-duration',
    /** The daily capacity is not a whole number between 1 and 20. */
    INVALID_DAILY_CAPACITY: 'appointment/invalid-daily-capacity',
    /** The body carried a field the backend does not accept. */
    UNEXPECTED_FIELD: 'appointment/unexpected-field',
    /** The change would invalidate an already booked appointment. */
    AVAILABILITY_CONFLICTS: 'appointment/availability-conflicts',
    /** The new capacity is below the number of appointments already booked. */
    CAPACITY_CONFLICTS: 'appointment/capacity-conflicts',
};

/**
 * The weekday names in the order the schedule is SHOWN.
 *
 * The vocabulary is the backend's own `WEEKDAY_NAMES`; only the display order
 * differs (the backend groups the entries by weekday itself).
 */
export const WEEKDAY_NAMES = DOCTOR_AVAILABILITY_WEEKDAYS;

/** The slot lengths the backend accepts. */
export const SUPPORTED_SLOT_DURATIONS = DOCTOR_AVAILABILITY_SLOT_DURATIONS;

/** The largest daily capacity the backend accepts. */
export const MAX_DAILY_CAPACITY = DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY;

/**
 * Turns a value into a whole number inside the backend's accepted range.
 *
 * @param {*} value the raw value
 * @param {number} fallback the value used when the input is not usable
 * @param {number} max the largest accepted value
 * @returns {number} a whole number between 1 and `max`
 */
const toBoundedInteger = (value, fallback, max) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    const whole = Math.trunc(number);
    if (whole < 1) return 1;
    return Math.min(whole, max);
};

/**
 * Normalises one working-hour interval.
 *
 * An interval the backend could never have stored (an unknown weekday or a
 * malformed clock time) is dropped, so the UI can never show a value it would
 * refuse to save.
 *
 * @param {*} entry the raw interval
 * @returns {{day: string, start: string, end: string}|null} the normalised
 *   interval, or null when it is not usable
 */
const normaliseInterval = (entry) => {
    if (!entry || typeof entry !== 'object') return null;
    const day = typeof entry.day === 'string' ? entry.day.trim() : '';
    const start = typeof entry.start === 'string' ? entry.start.trim() : '';
    const end = typeof entry.end === 'string' ? entry.end.trim() : '';

    if (!WEEKDAY_NAMES.includes(day)) return null;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(start)) return null;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(end)) return null;

    return { day, start, end };
};

/**
 * Normalises the availability payload of the backend.
 *
 * @param {object} payload the raw response body
 * @returns {{timeZone: string, weeklyWorkingHours: object[], slotDurationMinutes: number,
 *   dailyCapacity: number}} the normalised configuration
 */
export const normaliseDoctorAvailability = (payload = {}) => ({
    timeZone:
        typeof payload.timeZone === 'string' && isValidIanaTimeZone(payload.timeZone)
            ? payload.timeZone.trim()
            : DOCTOR_AVAILABILITY_DEFAULT_TIME_ZONE,
    weeklyWorkingHours: Array.isArray(payload.weeklyWorkingHours)
        ? payload.weeklyWorkingHours.map(normaliseInterval).filter(Boolean)
        : [],
    slotDurationMinutes: SUPPORTED_SLOT_DURATIONS.includes(payload.slotDurationMinutes)
        ? payload.slotDurationMinutes
        : DOCTOR_AVAILABILITY_DEFAULT_SLOT_DURATION,
    dailyCapacity: toBoundedInteger(
        payload.dailyCapacity,
        DOCTOR_AVAILABILITY_DEFAULT_DAILY_CAPACITY,
        MAX_DAILY_CAPACITY
    ),
});

/**
 * GET /doctor/availability
 *
 * The authenticated doctor's own availability configuration. The doctor is
 * resolved from the verified token by the backend, so no doctor id is sent.
 *
 * @returns {Promise<object>} the normalised configuration
 */
export const fetchDoctorAvailability = async () => {
    const { data } = await api.get(endpoints.doctorAvailabilityConfig);
    return normaliseDoctorAvailability(data);
};

/**
 * Builds the body of an availability update.
 *
 * ONLY the four fields the backend accepts are included - the backend
 * refuses any other field with 400 `appointment/unexpected-field`. Closed
 * weekdays are represented by the ABSENCE of their entry, exactly as the
 * backend expects.
 *
 * @param {object} configuration the configuration to save
 * @returns {object} the request body
 */
export const buildDoctorAvailabilityPayload = (configuration = {}) => {
    const intervals = Array.isArray(configuration.weeklyWorkingHours)
        ? configuration.weeklyWorkingHours.map(normaliseInterval).filter(Boolean)
        : [];

    return {
        timeZone:
            typeof configuration.timeZone === 'string' && isValidIanaTimeZone(configuration.timeZone)
                ? configuration.timeZone.trim()
                : DOCTOR_AVAILABILITY_DEFAULT_TIME_ZONE,
        weeklyWorkingHours: intervals,
        slotDurationMinutes: SUPPORTED_SLOT_DURATIONS.includes(configuration.slotDurationMinutes)
            ? configuration.slotDurationMinutes
            : DOCTOR_AVAILABILITY_DEFAULT_SLOT_DURATION,
        dailyCapacity: toBoundedInteger(
            configuration.dailyCapacity,
            DOCTOR_AVAILABILITY_DEFAULT_DAILY_CAPACITY,
            MAX_DAILY_CAPACITY
        ),
    };
};

/**
 * PUT /doctor/availability
 *
 * Saves the doctor's own availability configuration.
 *
 * The backend REFUSES a change that would invalidate an already booked
 * appointment and REFUSES a daily capacity below the number of appointments
 * already booked on a day. The existing bookings are never cancelled or
 * modified by this request.
 *
 * @param {object} configuration the configuration to save
 * @returns {Promise<object>} the normalised configuration the backend stored
 */
export const updateDoctorAvailability = async (configuration) => {
    const { data } = await api.put(
        endpoints.doctorAvailabilityConfig,
        buildDoctorAvailabilityPayload(configuration)
    );
    return normaliseDoctorAvailability(data);
};

/**
 * Normalises an Axios error into a message that is safe to show to a doctor.
 *
 * The shared response interceptor already turns a 403 and a 5xx into a
 * `userMessage`, and `getApiErrorMessage` prefers that value. The two 409
 * answers of the availability endpoint get an EXPLICIT explanation, because
 * they are a normal outcome of changing a schedule that already has bookings.
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeDoctorAvailabilityError = (
    error,
    fallback = 'Something went wrong. Please try again.'
) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.code;

    if (status === 409 && code === DOCTOR_AVAILABILITY_ERROR_CODES.CAPACITY_CONFLICTS) {
        return (
            'Your daily capacity cannot be lower than the number of appointments '
            + 'already booked on a day. Existing bookings are unaffected - raise the '
            + 'capacity or wait until the booked appointments are rescheduled.'
        );
    }

    if (status === 409 && code === DOCTOR_AVAILABILITY_ERROR_CODES.AVAILABILITY_CONFLICTS) {
        return (
            'This change would invalidate appointments that are already booked. '
            + 'No appointment was changed - please cancel or reschedule the affected '
            + 'bookings first, then try again.'
        );
    }

    return getApiErrorMessage(error, fallback);
};

const doctorAvailabilityService = {
    DOCTOR_AVAILABILITY_ERROR_CODES,
    WEEKDAY_NAMES,
    SUPPORTED_SLOT_DURATIONS,
    MAX_DAILY_CAPACITY,
    normaliseDoctorAvailability,
    fetchDoctorAvailability,
    buildDoctorAvailabilityPayload,
    updateDoctorAvailability,
    describeDoctorAvailabilityError,
};

export default doctorAvailabilityService;

