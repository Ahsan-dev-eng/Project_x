/**
 * ============================================================================
 *  Doctor self-registration and verification — dedicated API service layer
 * ============================================================================
 *  Every Module 4 request lives here so the pages never talk to Axios
 *  directly. The shared `api` instance is reused, which means the existing
 *  authentication interceptor (Firebase ID token / backend session token) and
 *  the existing error normalisation are applied automatically.
 *
 *  Backend contract (verified against backend commit 5a31068)
 *  ---------------------------------------------------------
 *  - POST /doctor/application            (any authenticated user)
 *  - GET  /doctor/application/status      (any authenticated user)
 *  - POST /doctor/application/resubmit    (any authenticated user)
 *  - GET  /admin/doctors                  (Admin only)
 *  - PATCH /admin/doctors/:id/verify      (Admin only)
 *  - GET  /admin/doctors/:id/credentials/:fileIndex  (Admin only, binary)
 *
 *  Multipart field names (verified in backend/middleware/upload.js and
 *  backend/middleware/validators.js):
 *  - the supporting documents travel under the repeated field `credentials`
 *  - the application fields travel as plain text fields: `name`,
 *    `licenseNumber`, `qualifications`, `specializations`, `experience`,
 *    `contact`, `hospital`, `location`
 *  - the backend rejects ANY other body field with a 400, so only these
 *    names are ever sent.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `describeDoctorApplicationError(error)`.
 *
 *  No health information and no credential bytes are ever written to
 *  localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';

/**
 * The application lifecycle, exactly as the backend defines it in
 * `backend/models/index.js` (DOCTOR_APPLICATION_STATUSES).
 */
export const DOCTOR_APPLICATION_STATUSES = [
    'pending',
    'under-review',
    'requires-changes',
    'approved',
    'rejected',
    'suspended',
];

/**
 * The states an applicant may resubmit from, exactly as the backend defines
 * them in `backend/models/index.js` (RESUBMITTABLE_STATUSES). The backend
 * enforces this rule itself, so it cannot be bypassed by calling the
 * endpoint directly.
 */
export const RESUBMITTABLE_STATUSES = ['requires-changes', 'rejected'];

/**
 * The human readable label of every application status.
 *
 * This lives in the service so the applicant view and the Admin view can
 * never drift apart and show the same status under different names.
 */
export const APPLICATION_STATUS_LABELS = {
    pending: 'Pending review',
    'under-review': 'Under review',
    'requires-changes': 'Changes requested',
    approved: 'Approved',
    rejected: 'Rejected',
    suspended: 'Suspended',
};

/**
 * The semantic colour of every application status, using the MUI palette
 * names so both views render the status consistently.
 */
export const APPLICATION_STATUS_TONES = {
    pending: 'warning',
    'under-review': 'info',
    'requires-changes': 'warning',
    approved: 'success',
    rejected: 'error',
    suspended: 'error',
};

/** The label of a status, with a safe fallback for an unknown value. */
export const applicationStatusLabel = (status) =>
    APPLICATION_STATUS_LABELS[status] || 'Unknown status';

/** The tone of a status, with a safe fallback for an unknown value. */
export const applicationStatusTone = (status) => APPLICATION_STATUS_TONES[status] || 'default';

/** Maximum number of credential files a single application may carry. */
export const MAX_CREDENTIAL_FILES = 5;

/** Maximum accepted size of a single credential file (10 MB). */
export const MAX_CREDENTIAL_SIZE_BYTES = 10 * 1024 * 1024;

/** The file types the backend permits for a credential. */
export const ACCEPTED_CREDENTIAL_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
];

/**
 * The application fields the backend accepts, in the order the form shows
 * them. Anything outside this list is rejected by the backend with a 400,
 * so the service must never append anything else to the form data.
 */
export const APPLICATION_TEXT_FIELDS = [
    'name',
    'licenseNumber',
    'qualifications',
    'specializations',
    'experience',
    'contact',
    'hospital',
    'location',
];

/** The multipart field name the credential documents travel under. */
export const CREDENTIAL_FIELD_NAME = 'credentials';

/**
 * Normalises an Axios error into a message that is safe to show to a user.
 *
 * The shared response interceptor already turns a 403 and a 5xx into a
 * `userMessage`, and `getApiErrorMessage` prefers that value. Everything else
 * falls back to the backend's own `{ error }` payload.
 */
export const describeDoctorApplicationError = (
    error,
    fallback = 'Something went wrong. Please try again.'
) => getApiErrorMessage(error, fallback);

/**
 * Turns the applicant's own application into the flat payload the backend
 * expects. Unknown keys are dropped so the client can never send a field the
 * backend would reject.
 */
const toApplicationPayload = (application = {}) => {
    const payload = {};
    APPLICATION_TEXT_FIELDS.forEach((field) => {
        const value = application[field];
        if (value === undefined || value === null) return;
        // The backend trims and validates every text field itself, so the
        // raw value is forwarded untouched.
        payload[field] = value;
    });
    return payload;
};

/**
 * Builds the multipart body of a doctor application.
 *
 * The credentials are appended under the repeated `credentials` field name
 * and the application fields travel as plain text fields.
 */
export const buildDoctorApplicationFormData = (application = {}, credentialFiles = []) => {
    const formData = new FormData();

    const payload = toApplicationPayload(application);
    APPLICATION_TEXT_FIELDS.forEach((field) => {
        if (payload[field] === undefined) return;
        formData.append(field, String(payload[field]));
    });

    const files = Array.isArray(credentialFiles) ? credentialFiles : [credentialFiles];
    files.filter(Boolean).forEach((file) => {
        // The original file name travels with the part automatically because a
        // File object carries its own name. It is NOT passed as a third
        // argument, which would make the browser create a second File object.
        formData.append(CREDENTIAL_FIELD_NAME, file);
    });

    return formData;
};

/**
 * POST /doctor/application
 *
 * Submits a doctor application. The applicant is taken from the verified
 * token by the backend, so no user id is ever sent from the browser.
 *
 * @param {object} application the application fields
 * @param {File[]} credentialFiles the supporting documents (max 5)
 * @param {(percent: number) => void} [onProgress] upload progress callback
 * @returns {Promise<{applicationId: string, verificationStatus: string,
 *   applicationSubmittedAt: string, credentialsSubmitted: boolean}>}
 */
export const submitDoctorApplication = async (application, credentialFiles = [], onProgress) => {
    const formData = buildDoctorApplicationFormData(application, credentialFiles);

    const { data } = await api.post(endpoints.doctorApplication, formData, {
        // The Content-Type is deliberately NOT set to `multipart/form-data`
        // with a hand-written boundary. Axios removes the header in the
        // browser so the browser can add the correct boundary itself.
        headers: { 'Content-Type': undefined },
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        },
    });

    return data;
};

/**
 * The exact message the backend returns when the authenticated user has no
 * doctor application at all
 * (backend/controllers/doctorApplications.js, `getApplicationStatus`).
 */
export const NO_DOCTOR_APPLICATION_MESSAGE = 'No doctor application found for this account';

/**
 * Identifies ONLY the backend's explicit "no application" 404.
 *
 * Any other 404 (for example a route that is not deployed) is a genuine
 * failure and must continue through the normal error path.
 */
export const isNoDoctorApplicationError = (error) =>
    error?.response?.status === 404 &&
    error?.response?.data?.error === NO_DOCTOR_APPLICATION_MESSAGE;

/**
 * GET /doctor/application/status
 *
 * The status of the authenticated applicant's own application. The response
 * never contains storage keys and never contains the licence number.
 *
 * @returns {Promise<{verificationStatus: string, applicationSubmittedAt: string,
 *   applicationNote: string, credentialsSubmitted: boolean, credentialCount: number}>}
 */
export const getDoctorApplicationStatus = async () => {
    const { data } = await api.get(endpoints.doctorApplicationStatus);
    return data;
};

/**
 * POST /doctor/application/resubmit
 *
 * Submits a corrected application after the administrator asked for changes.
 * The backend enforces which states may be resubmitted from, so the rule
 * cannot be bypassed by calling the endpoint directly.
 *
 * The licence number MUST be present. The backend unsets the stored licence
 * number whenever the field is omitted from a resubmission, so an empty value
 * would silently erase it. The guard below makes that impossible to trigger
 * by accident.
 *
 * @param {object} application the application fields
 * @param {File[]} credentialFiles the replacement documents (max 5)
 * @param {(percent: number) => void} [onProgress] upload progress callback
 * @returns {Promise<object>} the updated applicant status payload
 */
export const resubmitDoctorApplication = async (application, credentialFiles = [], onProgress) => {
    const licenseNumber = application?.licenseNumber;
    if (typeof licenseNumber !== 'string' || !licenseNumber.trim()) {
        throw new Error(
            'A licence number is required to resubmit a doctor application. It cannot be left empty.'
        );
    }

    const formData = buildDoctorApplicationFormData(application, credentialFiles);

    const { data } = await api.post(endpoints.doctorApplicationResubmit, formData, {
        headers: { 'Content-Type': undefined },
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        },
    });

    return data;
};

/**
 * GET /admin/doctors
 *
 * Lists the catalogue profiles with their account linkage and approval state.
 * Admin only. The backend answers with a bare JSON array, so it is wrapped
 * here to keep the caller safe against an empty or unexpected payload.
 *
 * @returns {Promise<object[]>}
 */
export const getAdminDoctorApplications = async () => {
    const { data } = await api.get(endpoints.adminDoctors);
    return Array.isArray(data) ? data : [];
};

/**
 * Finds ONE doctor application in the Admin list.
 *
 * The backend has NO Admin-only detail endpoint (`GET /admin/doctors/:id`),
 * so the Admin list is the only AUTHORISED source of an application summary.
 *
 * The public catalogue route (`GET /doctor_info/:id`) is deliberately not
 * used instead: it is not Admin protected, it hides every application that is
 * not yet approved (`publicDoctorFilter`), and the model strips the licence
 * number from its public representation.
 *
 * @param {string} doctorId the doctor profile id
 * @returns {Promise<object|null>} the application, or null when it is not listed
 */
export const getAdminDoctorApplicationById = async (doctorId) => {
    const applications = await getAdminDoctorApplications();
    return applications.find((application) => application._id === doctorId) || null;
};

/**
 * The maximum length of the administrator's note, matching the backend's
 * `doctorVerificationValidation` rule.
 */
export const MAX_DOCTOR_VERIFICATION_NOTE_LENGTH = 500;

/**
 * PATCH /admin/doctors/:id/verify
 *
 * Approves, rejects, suspends or asks for changes on a doctor profile.
 * Admin only.
 *
 * The request body field for the administrator's feedback is `note` — the
 * backend rejects any other name, so `reviewNotes` is deliberately NOT used.
 *
 * @param {string} doctorId the doctor profile id
 * @param {string} status one of DOCTOR_APPLICATION_STATUSES
 * @param {string} [note] the note shown to the applicant (max 500 characters)
 * @returns {Promise<{doctorId: string, verificationStatus: string,
 *   verifiedAt: string|null, accountRole: string|null}>}
 */
export const verifyDoctorApplication = async (doctorId, status, note = '') => {
    // The backend validates both fields, but failing here keeps a malformed
    // request from ever reaching the API.
    if (!DOCTOR_APPLICATION_STATUSES.includes(status)) {
        throw new Error(`Unsupported verification status: ${status}`);
    }

    // The backend trims the note as well and limits it to 500 characters.
    const trimmedNote = typeof note === 'string' ? note.trim() : '';
    if (trimmedNote.length > MAX_DOCTOR_VERIFICATION_NOTE_LENGTH) {
        throw new Error(
            `The note must be at most ${MAX_DOCTOR_VERIFICATION_NOTE_LENGTH} characters`
        );
    }

    const { data } = await api.patch(endpoints.adminDoctorVerify(doctorId), {
        status,
        note: trimmedNote,
    });
    return data;
};

/**
 * GET /admin/doctors/:id/credentials/:fileIndex
 *
 * Downloads one credential document of a doctor application. Admin only.
 *
 * The endpoint streams the raw file, so the response is requested as a blob
 * and is NEVER parsed as JSON. The blob is handed back untouched together
 * with the filename the backend suggested.
 *
 * @param {string} doctorId the doctor profile id
 * @param {number} fileIndex the zero-based index of the credential
 * @returns {Promise<{blob: Blob, fileName: string}>}
 */
export const downloadDoctorCredential = async (doctorId, fileIndex) => {
    const response = await api.get(endpoints.adminDoctorCredential(doctorId, fileIndex), {
        responseType: 'blob',
    });

    const fileName = parseDownloadFileName(response.headers?.['content-disposition']);

    return {
        blob: response.data,
        fileName: fileName || `credential-${fileIndex + 1}`,
    };
};

/**
 * Reads the filename the backend suggested in the `Content-Disposition`
 * header. The header is emitted by the backend, so it is parsed defensively.
 */
const parseDownloadFileName = (contentDisposition) => {
    if (!contentDisposition || typeof contentDisposition !== 'string') return '';
    const match = /filename\*?=(?:UTF-8''|")?([^";]+)"?/i.exec(contentDisposition);
    return match ? decodeURIComponent(match[1].trim()) : '';
};

/**
 * GET /users/me
 *
 * The profile of the currently authenticated caller. This is the only
 * authoritative source of the user's role — the role is read from the
 * MongoDB `usersInfo` collection on the server and a client supplied flag is
 * never trusted.
 *
 * @returns {Promise<{_id: string, email: string, name: string, role: string}>}
 */
export const getCurrentUserProfile = async () => {
    const { data } = await api.get(endpoints.currentUser);
    return data;
};

const doctorApplicationsService = {
    DOCTOR_APPLICATION_STATUSES,
    RESUBMITTABLE_STATUSES,
    APPLICATION_STATUS_LABELS,
    APPLICATION_STATUS_TONES,
    MAX_DOCTOR_VERIFICATION_NOTE_LENGTH,
    applicationStatusLabel,
    applicationStatusTone,
    MAX_CREDENTIAL_FILES,
    MAX_CREDENTIAL_SIZE_BYTES,
    ACCEPTED_CREDENTIAL_TYPES,
    APPLICATION_TEXT_FIELDS,
    CREDENTIAL_FIELD_NAME,
    NO_DOCTOR_APPLICATION_MESSAGE,
    describeDoctorApplicationError,
    isNoDoctorApplicationError,
    buildDoctorApplicationFormData,
    submitDoctorApplication,
    getDoctorApplicationStatus,
    resubmitDoctorApplication,
    getAdminDoctorApplications,
    getAdminDoctorApplicationById,
    verifyDoctorApplication,
    downloadDoctorCredential,
    getCurrentUserProfile,
};

export default doctorApplicationsService;


