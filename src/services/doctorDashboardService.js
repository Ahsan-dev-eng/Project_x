/**
 * ============================================================================
 *  Doctor dashboard — dedicated API service layer
 * ============================================================================
 *  Every Doctor Dashboard request lives here so the pages never talk to Axios
 *  directly. The shared `api` instance is reused, which means the existing
 *  authentication interceptor (Firebase ID token / backend session token) and
 *  the existing error normalisation are applied automatically.
 *
 *  Backend contract (verified against backend/controllers/doctorDashboard.js)
 *  -------------------------------------------------------------------------
 *  - GET /doctor/profile              (approved doctor only)
 *  - GET /doctor/dashboard/overview   (approved doctor only)
 *
 *  Both routes are gated by the backend's `requireDoctor` middleware, which
 *  resolves the doctor from the verified token only. There is no doctor id in
 *  the path or the query string, so a doctor can never read another doctor's
 *  profile or counters. A suspended, rejected or pending doctor is refused by
 *  the backend with a 403, exactly like every other doctor-only endpoint.
 *
 *  The APPOINTMENT endpoints (`GET /doctor/appointments` and
 *  `GET /doctor/appointments/:id`) are deliberately NOT used yet: the
 *  appointment management UI belongs to a later phase of the dashboard.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `describeDoctorDashboardError(error)`. The shared response interceptor
 *  already turns a 403 and a 5xx into a `userMessage`, and a failed request
 *  never invalidates the Firebase identity - it only fails this screen.
 *
 *  No health information and no credential bytes are ever written to
 *  localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import {
    DOCTOR_PROFILE_IMAGE_ACCEPTED_TYPES,
    DOCTOR_PROFILE_IMAGE_FIELD_NAME,
    DOCTOR_PROFILE_IMAGE_MAX_SIZE_BYTES,
} from '../validation/schemas';

/**
 * The profile photograph rules, re-exported from the shared validation module
 * so the service and the uploader always agree with the backend.
 */
export const PROFILE_IMAGE_FIELD_NAME = DOCTOR_PROFILE_IMAGE_FIELD_NAME;
export const PROFILE_IMAGE_ACCEPTED_TYPES = DOCTOR_PROFILE_IMAGE_ACCEPTED_TYPES;
export const PROFILE_IMAGE_MAX_SIZE_BYTES = DOCTOR_PROFILE_IMAGE_MAX_SIZE_BYTES;

/**
 * The LEGACY appointment statuses the backend stores in the `status` field.
 *
 * This mirrors the backend's `APPOINTMENT_STATUSES` exactly and it drives the
 * server-side `Pending`/`Paid` filter ONLY. `Paid` is the PAYMENT state
 * written by `PUT /appointments/:id/pay` - it is NOT a confirmation.
 *
 * The CANONICAL booking lifecycle lives in a different field
 * (`appointmentStatus`) and is never mixed with this one.
 */
export const DOCTOR_APPOINTMENT_STATUSES = ['Pending', 'Paid'];

/**
 * The visible label of every canonical booking lifecycle state.
 *
 * The backend reports the lifecycle of an appointment in `appointmentStatus`:
 * `Reserved`, `Confirmed`, `Completed`, `Cancelled` or `Expired`. The doctor
 * dashboard reads `Reserved` as "Pending" and `Confirmed` as "Booked"; every
 * other state keeps its own name.
 */
export const DOCTOR_BOOKING_STATUS_LABELS = {
    Reserved: 'Pending',
    Confirmed: 'Booked',
    Completed: 'Completed',
    Cancelled: 'Cancelled',
    Expired: 'Expired',
};

/**
 * The label used when the backend reports no canonical booking status.
 *
 * A legacy appointment has NO `appointmentStatus`, so the dashboard must not
 * claim that it is Booked - and it must never fall back to the legacy
 * `status`, whose `Paid` value is a PAYMENT state and not a confirmation.
 */
export const DOCTOR_BOOKING_STATUS_UNKNOWN_LABEL = 'Unknown';

/**
 * Maps the canonical booking lifecycle of an appointment to its visible
 * label.
 *
 * The mapping reads `appointmentStatus` and NOTHING else: the legacy `status`
 * and the `paymentStatus` are never consulted, so a legacy appointment can
 * never be presented as Booked and a paid appointment can never be presented
 * as Booked either.
 *
 * @param {string|null} appointmentStatus the canonical booking status
 * @returns {string} the visible booking label
 */
export const mapBookingStatusLabel = (appointmentStatus) => {
    if (!appointmentStatus) return DOCTOR_BOOKING_STATUS_UNKNOWN_LABEL;
    return (
        DOCTOR_BOOKING_STATUS_LABELS[appointmentStatus] ||
        DOCTOR_BOOKING_STATUS_UNKNOWN_LABEL
    );
};

/**
 * The sort orders the doctor appointment list accepts.
 *
 * The backend always sorts by the appointment date; only the direction is
 * the client's choice.
 */
export const DOCTOR_APPOINTMENT_SORTS = ['date_asc', 'date_desc'];

/** The default page size of the doctor appointment list. */
export const DOCTOR_APPOINTMENT_PAGE_SIZE = 10;

/**
 * The largest page size the backend accepts (`limit` is capped at 100).
 */
export const DOCTOR_APPOINTMENT_MAX_LIMIT = 100;

/**
 * The record categories a patient can consent to.
 *
 * This mirrors the backend's `CONSENT_SCOPES`. It is used to label the
 * scopes of a consent grant, never to request a record.
 */
export const CONSENT_RECORD_SCOPES = [
    'profile',
    'history',
    'allergies',
    'documents',
    'prescriptions',
    'consultations',
];

/**
 * Normalises an Axios error into a message that is safe to show to a doctor.
 *
 * The shared response interceptor already turns a 403 and a 5xx into a
 * `userMessage`, and `getApiErrorMessage` prefers that value. Everything else
 * falls back to the backend's own `{ error }` payload.
 *
 * @param {Error} error the rejected Axios error
 * @param {string} fallback the message to use when the error carries none
 * @returns {string} a message that is safe to render
 */
export const describeDoctorDashboardError = (
    error,
    fallback = 'Something went wrong. Please try again.'
) => getApiErrorMessage(error, fallback);

/**
 * The counters the backend returns in `GET /doctor/dashboard/overview`.
 *
 * The list is explicit so a missing or renamed counter can never turn into
 * `undefined` in the UI.
 */
export const DOCTOR_OVERVIEW_COUNTERS = [
    'appointments',
    'appointmentsPending',
    'appointmentsPaid',
    'appointmentsUpcoming',
    'appointmentsToday',
    'consentingPatients',
];

/**
 * Turns a value into a finite, non-negative number.
 *
 * A counter the backend did not send is reported as 0 instead of `undefined`,
 * so the dashboard never renders "undefined appointments".
 *
 * @param {*} value the raw value
 * @returns {number} a finite, non-negative number
 */
const toCount = (value) => {
    const number = Number(value);
    return Number.isFinite(number) && number >= 0 ? number : 0;
};

/**
 * Normalises the profile payload.
 *
 * The backend already sends an explicit field list, so this only guarantees
 * that every field the UI reads exists and has the expected type. A missing
 * value becomes an empty string (or `null`), never `undefined`.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised profile
 */
const normaliseProfile = (payload = {}) => ({
    _id: payload._id || '',
    name: payload.name || '',
    email: payload.email || '',
    image: payload.image || '',
    qualifications: payload.qualifications || '',
    specializations: payload.specializations || '',
    department: payload.department || '',
    experience: typeof payload.experience === 'number' ? payload.experience : null,
    contact: payload.contact || '',
    hospital: payload.hospital || '',
    location: payload.location || '',
    consultation_fee: typeof payload.consultation_fee === 'number' ? payload.consultation_fee : 0,
    availability: Array.isArray(payload.availability) ? payload.availability : [],
    rating: typeof payload.rating === 'number' ? payload.rating : 0,
    top_rated: payload.top_rated === true,
    verificationStatus: payload.verificationStatus || '',
    verifiedAt: payload.verifiedAt || null,
    verificationNote: payload.verificationNote || '',
    isSelfRegistration: payload.isSelfRegistration === true,
    applicationSubmittedAt: payload.applicationSubmittedAt || null,
    // Whether a licence number exists on file. The NUMBER itself is never
    // returned by the backend, so it can never be displayed here.
    licenseNumberOnFile: payload.licenseNumberOnFile === true,
    profileComplete: payload.profileComplete === true,
    profileCompletion: Math.min(100, toCount(payload.profileCompletion)),
});


/**
 * Normalises the overview payload.
 *
 * @param {object} payload the raw response body
 * @returns {object} the normalised overview
 */
const normaliseOverview = (payload = {}) => ({
    verificationStatus: payload.verificationStatus || '',
    verifiedAt: payload.verifiedAt || null,
    profileComplete: payload.profileComplete === true,
    profileCompletion: Math.min(100, toCount(payload.profileCompletion)),
    counts: DOCTOR_OVERVIEW_COUNTERS.reduce(
        (counts, key) => ({ ...counts, [key]: toCount(payload.counts?.[key]) }),
        {}
    ),
    appointmentsByStatus:
        payload.appointmentsByStatus && typeof payload.appointmentsByStatus === 'object'
            ? payload.appointmentsByStatus
            : {},
});

/**
 * GET /doctor/profile
 *
 * The authenticated doctor's own professional profile.
 *
 * The doctor is identified ONLY by the verified token - there is no doctor id
 * in the path, the query string or the body. The licence number itself is
 * never part of the response; only `licenseNumberOnFile` is reported.
 *
 * @returns {Promise<object>} the normalised professional profile
 */
export const fetchDoctorProfile = async () => {
    const { data } = await api.get(endpoints.doctorProfile);
    return normaliseProfile(data);
};

/* -------------------------------------------------------------------------
 * Doctor profile management (Phase 1 - backend Phase 1)
 * ------------------------------------------------------------------------- */

/**
 * The EXACT nine fields a doctor may change on their own professional
 * profile.
 *
 * The backend refuses every other field, so the serializer never forwards
 * anything outside this list. The verification state, the licence number, the
 * account linkage, the photograph and the availability schedule are NOT part
 * of it.
 */
export const DOCTOR_PROFILE_UPDATE_FIELDS = [
    'name',
    'qualifications',
    'specializations',
    'contact',
    'hospital',
    'location',
    'department',
    'experience',
    'consultation_fee',
];

/**
 * The permitted fields that travel as a NUMBER instead of as text.
 */
const PROFILE_NUMERIC_FIELDS = ['experience', 'consultation_fee'];

/**
 * Turns a value into the comparable text used to detect a change.
 *
 * A numeric value and its text form compare EQUAL, so `45` and `'45.00'` are
 * the same value and the field is therefore never sent again.
 *
 * @param {*} value the raw value
 * @returns {string} the comparable text
 */
const toComparableText = (value) => {
    if (value === undefined || value === null) return '';
    const text = String(value).trim();
    if (text === '') return '';
    if (/^-?\d+(\.\d+)?$/.test(text)) return String(Number(text));
    return text;
};

/**
 * Builds the body of `PUT /doctor/profile`.
 *
 * ONLY the fields the doctor actually changed are sent, so a field that was
 * not touched can never be cleared by accident. Every key outside
 * `DOCTOR_PROFILE_UPDATE_FIELDS` is dropped, so the verification state, the
 * licence number, the account linkage, the photograph and the availability
 * schedule can never be submitted.
 *
 * @param {object} values the form values
 * @param {object} [original] the profile the form was opened with
 * @returns {object} the request body
 */
export const toProfileUpdatePayload = (values = {}, original = {}) => {
    const payload = {};

    DOCTOR_PROFILE_UPDATE_FIELDS.forEach((field) => {
        if (!Object.prototype.hasOwnProperty.call(values, field)) return;

        const next = toComparableText(values[field]);
        const previous = toComparableText(original[field]);

        // An untouched field is never sent.
        if (next === previous) return;

        // A NUMERIC field cannot be emptied, so it is simply left alone.
        if (next === '' && PROFILE_NUMERIC_FIELDS.includes(field)) return;

        payload[field] = PROFILE_NUMERIC_FIELDS.includes(field) ? Number(next) : next;
    });

    return payload;
};

/**
 * PUT /doctor/profile
 *
 * Updates the permitted professional information of the authenticated doctor.
 *
 * The doctor is identified ONLY by the verified token - there is no doctor id
 * in the path, the query string or the body.
 *
 * @param {object} payload the body built by `toProfileUpdatePayload`
 * @returns {Promise<object>} the normalised professional profile
 */
export const updateDoctorProfile = async (payload = {}) => {
    const { data } = await api.put(endpoints.doctorProfile, payload);
    return normaliseProfile(data);
};

/**
 * POST /doctor/profile/image
 *
 * Uploads the profile photograph of the authenticated doctor as multipart
 * form-data.
 *
 * The bytes travel to the backend through the authenticated API, so the
 * browser never talks to the storage provider directly and no storage
 * credential ever reaches the client. The backend answers with the PUBLIC
 * absolute URL of the stored image, and that URL is what the public doctor
 * pages display.
 *
 * @param {File} file the selected image
 * @param {(percent: number) => void} [onProgress] upload progress callback
 * @returns {Promise<{image: string}>} the public URL of the stored image
 */
export const uploadDoctorProfileImage = async (file, onProgress) => {
    const formData = new FormData();
    formData.append(PROFILE_IMAGE_FIELD_NAME, file);

    const { data } = await api.post(endpoints.doctorProfileImage, formData, {
        // The Content-Type is deliberately NOT set to `multipart/form-data`
        // with a hand-written boundary. Axios removes the header in the
        // browser so the browser can add the correct boundary itself.
        headers: { 'Content-Type': undefined },
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        },
    });

    return { image: data?.image || '' };
};

/**
 * DELETE /doctor/profile/image
 *
 * Removes the profile photograph of the authenticated doctor. The backend
 * clears the stored reference and answers with `{ image: '' }`.
 *
 * @returns {Promise<{image: string}>} the new (empty) image URL
 */
export const removeDoctorProfileImage = async () => {
    const { data } = await api.delete(endpoints.doctorProfileImage);
    return { image: data?.image || '' };
};

/**
 * GET /doctor/dashboard/overview
 *
 * The aggregate counters of the Doctor Dashboard.
 *
 * Every appointment metric is scoped to the doctor's own catalogue profile, so
 * the counters only ever include this doctor's appointments. No patient
 * identity and no health record is part of the response.
 *
 * @returns {Promise<object>} the normalised overview payload
 */
export const fetchDoctorDashboardOverview = async () => {
    const { data } = await api.get(endpoints.doctorDashboardOverview);
    return normaliseOverview(data);
};

/**
 * Normalises one appointment of the doctor dashboard.
 *
 * The backend already sends an explicit field list, so this only guarantees
 * that every field the UI reads exists and has the expected type. A patient
 * the backend could not resolve unambiguously arrives as `null`, and the UI
 * shows a fallback for it.
 *
 * THE PAYMENT STATE IS READ BACK, NEVER DERIVED
 * ---------------------------------------------
 * `paymentStatus` is the canonical PAYMENT state of the appointment and it is
 * written by the backend alone. It is therefore preserved exactly as the API
 * sent it. It is NEVER derived from the appointment `status`: a booked
 * appointment is not a paid appointment, and an appointment whose payment
 * state the backend did not report stays UNKNOWN instead of being reported as
 * paid.
 *
 * THREE SEPARATE STATUS FIELDS
 * ----------------------------
 * The backend reports the state of an appointment in THREE independent fields,
 * and the normaliser keeps them apart:
 *
 *   - `status`           the LEGACY field (`Pending` / `Paid`). It is
 *                        preserved exactly as the API sent it, because it
 *                        drives the server-side `Pending`/`Paid` filter and
 *                        the documented dashboard counters.
 *   - `appointmentStatus` the CANONICAL booking lifecycle
 *                        (`Reserved`, `Confirmed`, `Completed`, `Cancelled`,
 *                        `Expired` or `null`). It is preserved exactly as the
 *                        API sent it, including an explicit `null` for a
 *                        legacy record.
 *   - `bookingStatusLabel` the VISIBLE booking label the dashboard shows. It
 *                        is derived from `appointmentStatus` ALONE - never
 *                        from the legacy `status` and never from the
 *                        `paymentStatus`. A record without a canonical
 *                        booking status therefore reads "Unknown" and is
 *                        never presented as Booked.
 *
 * @param {object} payload the raw appointment
 * @returns {object} the normalised appointment
 */
export const normaliseDoctorAppointment = (payload = {}) => ({
    _id: payload._id || '',
    doctorId: payload.doctorId || '',
    userEmail: payload.userEmail || '',
    date: payload.date || null,
    time: payload.time || '',
    // The LEGACY status, exactly as the backend sent it. It keeps its meaning
    // and still drives the server-side `Pending`/`Paid` filter.
    status: payload.status || '',
    // The CANONICAL booking lifecycle, exactly as the backend sent it. A
    // missing value stays `null`, so a legacy record is never reported as
    // having a booking status it does not have.
    appointmentStatus: payload.appointmentStatus || null,
    // The VISIBLE booking label, derived from `appointmentStatus` alone.
    bookingStatusLabel: mapBookingStatusLabel(payload.appointmentStatus),
    // The canonical payment state. A missing value stays `null`, so the UI
    // can report an unknown payment status and never a false "Paid".
    paymentStatus: payload.paymentStatus || null,
    patient: payload.patient && payload.patient.email !== undefined
        ? {
            name: payload.patient.name || '',
            email: payload.patient.email || '',
        }
        : null,
});

/**
 * Normalises the pagination metadata of the doctor appointment list.
 *
 * @param {object} payload the raw pagination object
 * @returns {{page: number, limit: number, total: number, totalPages: number}}
 */
const normalisePagination = (payload = {}) => ({
    page: Math.max(1, toCount(payload.page) || 1),
    limit: Math.max(1, toCount(payload.limit) || DOCTOR_APPOINTMENT_PAGE_SIZE),
    total: toCount(payload.total),
    totalPages: toCount(payload.totalPages),
});

/**
 * Normalises one consenting patient of the doctor dashboard.
 *
 * The backend returns the PATIENT NAME only. It never returns the patient's
 * email address, so no email field exists here and the UI must not offer one.
 *
 * @param {object} payload the raw patient entry
 * @returns {object} the normalised patient entry
 */
export const normaliseDoctorPatient = (payload = {}) => ({
    _id: payload._id || '',
    patientId: payload.patientId || '',
    patientName: payload.patientName || '',
    doctorName: payload.doctorName || '',
    specialty: payload.specialty || '',
    recordScopes: Array.isArray(payload.recordScopes) ? payload.recordScopes : [],
    status: payload.status || '',
    grantedAt: payload.grantedAt || null,
    expiresOn: payload.expiresOn || null,
    revokedAt: payload.revokedAt || null,
});

/**
 * GET /doctor/appointments
 *
 * The appointments belonging to the authenticated doctor.
 *
 * The filtering and the pagination happen on the SERVER: the backend scopes
 * the query to the doctor's own catalogue profile, so the frontend never
 * receives and then filters the appointments of other doctors.
 *
 * Every returned appointment carries the canonical `paymentStatus` the
 * backend owns (`pending`, `paid`, `failed`, `refunded` or `refund_pending`).
 * It is preserved by the normaliser and is the ONLY source of the payment
 * state the dashboard shows.
 *
 * @param {object} [options] the query options
 * @param {number} [options.page] the 1-based page number
 * @param {number} [options.limit] the page size (1-100)
 * @param {string} [options.status] 'Pending' or 'Paid'
 * @param {string} [options.startDate] the inclusive `YYYY-MM-DD` lower bound
 * @param {string} [options.endDate] the inclusive `YYYY-MM-DD` upper bound
 * @param {string} [options.sort] 'date_asc' or 'date_desc'
 * @returns {Promise<{appointments: object[], pagination: object}>}
 */
export const fetchDoctorAppointments = async (options = {}) => {
    const params = {};

    const page = toCount(options.page);
    if (page) params.page = page;

    const limit = toCount(options.limit);
    if (limit) params.limit = Math.min(DOCTOR_APPOINTMENT_MAX_LIMIT, limit);

    // Only a status the backend actually stores is sent, so an unknown value
    // can never reach the API.
    if (DOCTOR_APPOINTMENT_STATUSES.includes(options.status)) {
        params.status = options.status;
    }

    if (options.startDate) params.startDate = options.startDate;
    if (options.endDate) params.endDate = options.endDate;

    if (DOCTOR_APPOINTMENT_SORTS.includes(options.sort)) {
        params.sort = options.sort;
    }

    const { data } = await api.get(endpoints.doctorAppointments, { params });

    return {
        appointments: Array.isArray(data?.appointments)
            ? data.appointments.map(normaliseDoctorAppointment)
            : [],
        pagination: normalisePagination(data?.pagination),
    };
};

/**
 * GET /doctor/appointments/:id
 *
 * A single appointment of the authenticated doctor.
 *
 * The backend scopes the lookup to the doctor's own appointments, so an
 * appointment of another doctor answers with the SAME 404 as an id that does
 * not exist. The frontend therefore never offers a way to look up somebody
 * else's appointment.
 *
 * @param {string} id the appointment id
 * @returns {Promise<object>} the normalised appointment
 */
export const fetchDoctorAppointment = async (id) => {
    const { data } = await api.get(endpoints.doctorAppointmentById(id));
    return normaliseDoctorAppointment(data);
};

/**
 * GET /health-records/doctor/patients
 *
 * The patients who have granted THIS doctor access to their health records.
 *
 * The backend returns ONLY the patients with an active, unexpired consent
 * grant for the authenticated doctor, and it returns a bare JSON array. The
 * patient's email address is never part of the response.
 *
 * @returns {Promise<object[]>} the normalised consenting patients
 */
export const fetchDoctorConsentingPatients = async () => {
    const { data } = await api.get(endpoints.doctorPatients);
    return Array.isArray(data) ? data.map(normaliseDoctorPatient) : [];
};

/**
 * Normalises the consent details of a doctor and a patient.
 *
 * The backend returns the PATIENT NAME only. It never returns the patient's
 * email address, so no email field exists here.
 *
 * @param {object} payload the raw consent grant
 * @returns {object} the normalised consent details
 */
export const normaliseDoctorConsent = (payload = {}) => ({
    _id: payload._id || '',
    patientId: payload.patientId || '',
    patientName: payload.patientName || '',
    doctorName: payload.doctorName || '',
    specialty: payload.specialty || '',
    // Only the scopes the backend can actually enforce are kept.
    recordScopes: Array.isArray(payload.recordScopes)
        ? payload.recordScopes.filter((scope) => CONSENT_RECORD_SCOPES.includes(scope))
        : [],
    status: payload.status || '',
    grantedAt: payload.grantedAt || null,
    expiresOn: payload.expiresOn || null,
    revokedAt: payload.revokedAt || null,
});

/**
 * GET /health-records/doctor/patients/:patientId/consent
 *
 * The CURRENT consent details of this doctor and this patient.
 *
 * The backend answers with a 403 when there is no grant at all, so the caller
 * can tell "no access" apart from "access but no records".
 *
 * @param {string} patientId the `usersInfo` id of the patient
 * @returns {Promise<object>} the normalised consent details
 */
export const fetchDoctorPatientConsent = async (patientId) => {
    const { data } = await api.get(endpoints.doctorPatientConsent(patientId));
    return normaliseDoctorConsent(data);
};

/**
 * GET /health-records/doctor/patients/:patientId/records?scope=:scope
 *
 * The records of ONE category that the patient consented to.
 *
 * The backend re-checks the consent on EVERY request, so a revoked or
 * expired grant is refused even when the patient list was loaded earlier.
 *
 * @param {string} patientId the `usersInfo` id of the patient
 * @param {string} scope one of `CONSENT_RECORD_SCOPES`
 * @returns {Promise<object[]>} the records of the category
 */
export const fetchDoctorPatientRecords = async (patientId, scope) => {
    // An unsupported scope is refused here, so the request never leaves the
    // browser with a value the backend would reject with a 400.
    if (!CONSENT_RECORD_SCOPES.includes(scope)) {
        throw new Error(`Unsupported record scope: ${scope}`);
    }

    const { data } = await api.get(endpoints.doctorPatientRecords(patientId), {
        params: { scope },
    });

    return Array.isArray(data) ? data : [];
};

/**
 * Reads the file name the backend suggested in the `Content-Disposition`
 * header.
 *
 * Both the plain `filename` and the RFC 5987 `filename*` form are understood.
 *
 * @param {string} contentDisposition the raw header value
 * @returns {string} the file name, or an empty string
 */
export const parseDownloadFileName = (contentDisposition) => {
    if (!contentDisposition || typeof contentDisposition !== 'string') return '';

    const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(contentDisposition);
    if (encoded) {
        try {
            return decodeURIComponent(encoded[1].trim().replace(/^"|"$/g, ''));
        } catch (error) {
            // A malformed encoding falls through to the plain form below.
        }
    }

    const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(contentDisposition);
    return plain ? plain[1].trim() : '';
};

/**
 * Turns a file name into one that is safe to hand to the browser.
 *
 * Path separators and control characters are removed, so a crafted name can
 * never turn into a path.
 *
 * @param {string} value the raw file name
 * @param {string} fallback the name to use when there is none
 * @returns {string} a safe file name
 */
export const safeDownloadFileName = (value, fallback = 'medical-document') => {
    if (typeof value !== 'string') return fallback;
    const cleaned = value.replace(/[\r\n"\\/:*?<>|]+/g, '_').trim();
    return cleaned || fallback;
};

/**
 * GET /health-records/doctor/patients/:patientId/documents/:documentId/download
 *
 * Downloads ONE medical document that the patient consented to.
 *
 * The bytes are streamed through the authenticated API, so no public storage
 * URL and no storage credential ever reaches the browser. The temporary
 * object URL is revoked as soon as the download was triggered.
 *
 * @param {string} patientId the `usersInfo` id of the patient
 * @param {string} documentId the id of the document
 * @param {string} [fallbackFileName] the name to use when the backend sends none
 * @returns {Promise<string>} the file name the browser received
 */
export const downloadDoctorPatientDocument = async (
    patientId,
    documentId,
    fallbackFileName
) => {
    const response = await api.get(
        endpoints.doctorPatientDocumentDownload(patientId, documentId),
        { responseType: 'blob' }
    );

    const fileName = safeDownloadFileName(
        parseDownloadFileName(response.headers?.['content-disposition']),
        safeDownloadFileName(fallbackFileName)
    );

    const blobUrl = window.URL.createObjectURL(response.data);
    try {
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } finally {
        // The object URL is revoked even when the download could not be
        // triggered, so the bytes never stay reachable.
        window.URL.revokeObjectURL(blobUrl);
    }

    return fileName;
};

const doctorDashboardService = {
    DOCTOR_OVERVIEW_COUNTERS,
    DOCTOR_APPOINTMENT_STATUSES,
    DOCTOR_BOOKING_STATUS_LABELS,
    DOCTOR_BOOKING_STATUS_UNKNOWN_LABEL,
    mapBookingStatusLabel,
    DOCTOR_APPOINTMENT_SORTS,
    DOCTOR_APPOINTMENT_PAGE_SIZE,
    DOCTOR_APPOINTMENT_MAX_LIMIT,
    CONSENT_RECORD_SCOPES,
    describeDoctorDashboardError,
    fetchDoctorProfile,
    updateDoctorProfile,
    uploadDoctorProfileImage,
    removeDoctorProfileImage,
    toProfileUpdatePayload,
    DOCTOR_PROFILE_UPDATE_FIELDS,
    PROFILE_IMAGE_FIELD_NAME,
    PROFILE_IMAGE_ACCEPTED_TYPES,
    PROFILE_IMAGE_MAX_SIZE_BYTES,
    fetchDoctorDashboardOverview,
    normaliseDoctorAppointment,
    normaliseDoctorPatient,
    fetchDoctorAppointments,
    fetchDoctorAppointment,
    fetchDoctorConsentingPatients,
    normaliseDoctorConsent,
    fetchDoctorPatientConsent,
    fetchDoctorPatientRecords,
    downloadDoctorPatientDocument,
    parseDownloadFileName,
    safeDownloadFileName,
};

export default doctorDashboardService;
