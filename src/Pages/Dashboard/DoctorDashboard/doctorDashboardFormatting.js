/**
 * Formatting helpers for the Doctor Dashboard.
 *
 * The appointment date is stored by the backend as `new Date('YYYY-MM-DD')`,
 * which is UTC midnight of that calendar day. Reading it with the local
 * timezone would shift it to the previous day for every visitor west of
 * UTC, so the calendar day is always taken from the UTC date part.
 */
import dayjs from 'dayjs';

/**
 * The `YYYY-MM-DD` calendar day of an appointment date.
 *
 * @param {string|Date} value the raw appointment date
 * @returns {string} the calendar day, or an empty string
 */
export const toApiDate = (value) => {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return date.toISOString().slice(0, 10);
};

/**
 * The human readable appointment date.
 *
 * @param {string|Date} value the raw appointment date
 * @returns {string} the formatted date, or a dash when there is none
 */
export const formatAppointmentDate = (value) => {
    const apiDate = toApiDate(value);
    if (!apiDate) return '—';
    return dayjs(apiDate).format('D MMM YYYY');
};

/**
 * The human readable appointment time.
 *
 * The backend stores the time as a `HH:mm` string.
 *
 * @param {string} value the raw appointment time
 * @returns {string} the formatted time, or a dash when there is none
 */
export const formatAppointmentTime = (value) => {
    if (!value) return '—';
    const match = /^(\d{1,2}):(\d{2})/.exec(String(value).trim());
    if (!match) return String(value);

    const hours = Number(match[1]);
    const minutes = match[2];
    const suffix = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 === 0 ? 12 : hours % 12;
    return `${displayHours}:${minutes} ${suffix}`;
};

/**
 * The colour of an appointment status chip.
 *
 * `Paid` is the PAYMENT state, so it is shown in the success colour, but it
 * is never presented as a confirmation.
 *
 * @param {string} status the appointment status
 * @returns {string} the Material UI chip colour
 */
export const appointmentStatusTone = (status) => {
    if (status === 'Paid') return 'success';
    if (status === 'Pending') return 'warning';
    return 'default';
};

/**
 * The explanation of the `Paid` status.
 *
 * The backend only writes `Pending` and `Paid`, and `Paid` is the payment
 * state - there is no confirmation state anywhere in the application.
 */
export const APPOINTMENT_STATUS_HINTS = {
    Pending: 'The appointment has been booked and is awaiting payment.',
    Paid: 'The patient has paid for this appointment. This is a payment status, not a confirmation.',
};

/**
 * The human readable label of a consent scope.
 *
 * @param {string} scope the consent scope
 * @returns {string} the label
 */
export const consentScopeLabel = (scope) =>
    ({
        profile: 'Health profile',
        history: 'Medical history',
        allergies: 'Allergies',
        documents: 'Medical documents',
        prescriptions: 'Prescriptions',
        consultations: 'Consultations',
    }[scope] || scope);

/**
 * The human readable label of a consent status.
 *
 * @param {string} status the consent status
 * @returns {string} the label
 */
export const consentStatusLabel = (status) =>
    ({
        Active: 'Access granted',
        Revoked: 'Access revoked',
        Expired: 'Access expired',
    }[status] || status || 'Unknown');

/**
 * The human readable calendar date of a medical record.
 *
 * The backend already sends the record dates as a plain `YYYY-MM-DD` string,
 * so there is no timezone to shift here.
 *
 * @param {string} value the raw date
 * @returns {string} the formatted date, or an empty string
 */
export const formatRecordDate = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return dayjs(date.toISOString().slice(0, 10)).format('D MMM YYYY');
};

/**
 * The human readable timestamp of a medical record.
 *
 * @param {string} value the raw timestamp
 * @returns {string} the formatted timestamp, or an empty string
 */
export const formatRecordDateTime = (value) => {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value);
    return dayjs(date).format('D MMM YYYY, HH:mm');
};

/**
 * The human readable size of a medical document.
 *
 * @param {number} value the size in bytes
 * @returns {string} the formatted size, or an empty string
 */
export const formatRecordBytes = (value) => {
    const bytes = Number(value);
    if (!Number.isFinite(bytes) || bytes < 0) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};
