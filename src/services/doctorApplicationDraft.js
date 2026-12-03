/**
 * ============================================================================
 *  Doctor application draft — a local copy of what the applicant submitted
 * ============================================================================
 *  Why this exists
 *  --------------
 *  The backend deliberately never returns the licence number to the applicant:
 *
 *  - `GET /doctor/application/status` reports only the status, the submitted
 *    date, the administrator's note and the credential count
 *    (`applicantStatusPayload` in backend/controllers/doctorApplications.js).
 *  - The public doctor catalogue strips `licenseNumber` in the model's
 *    `toJSON` transform, and a pending application is excluded from the
 *    catalogue altogether.
 *  - `GET /users/me` returns the account document, which has no licence number.
 *
 *  The backend ALSO unsets the stored licence number when a resubmission
 *  omits it (`update.$unset = { licenseNumber: '' }`). The only way to always
 *  send the current value back is therefore to keep a local copy of the values
 *  the applicant submitted.
 *
 *  This stores the applicant's OWN professional details only — never medical
 *  information — and every read is defensive, so a cleared or corrupted store
 *  simply yields an empty draft instead of breaking the form. The backend
 *  remains the authority: it normalises the licence number and enforces the
 *  unique index on it.
 * ============================================================================
 */

/** The browser storage key of the saved draft. */
export const DOCTOR_APPLICATION_DRAFT_STORAGE_KEY = 'mediMart:doctorApplicationDraft';

/**
 * The application fields that are mirrored into the draft. This is the same
 * list the API service sends, so the draft can never hold a field the backend
 * would reject.
 */
export const DRAFT_FIELDS = [
    'name',
    'licenseNumber',
    'qualifications',
    'specializations',
    'experience',
    'contact',
    'hospital',
    'location',
];

/** Returns the storage object, or null when it is unavailable. */
const getStorage = () => {
    try {
        if (typeof window === 'undefined' || !window.localStorage) return null;
        return window.localStorage;
    } catch (error) {
        // Access to storage can throw when the browser blocks it.
        return null;
    }
};

/**
 * Saves the application the applicant just submitted.
 *
 * @param {object} application the submitted application fields
 * @returns {boolean} whether the draft was stored
 */
export const saveDoctorApplicationDraft = (application = {}) => {
    const storage = getStorage();
    if (!storage) return false;

    const draft = {};
    DRAFT_FIELDS.forEach((field) => {
        const value = application[field];
        if (value === undefined || value === null) return;
        draft[field] = value;
    });

    try {
        storage.setItem(DOCTOR_APPLICATION_DRAFT_STORAGE_KEY, JSON.stringify(draft));
        return true;
    } catch (error) {
        // A full or blocked store must never break the submission itself.
        return false;
    }
};

/**
 * Reads the saved draft.
 *
 * @returns {object|null} the saved fields, or null when there is no usable draft
 */
export const readDoctorApplicationDraft = () => {
    const storage = getStorage();
    if (!storage) return null;

    let raw;
    try {
        raw = storage.getItem(DOCTOR_APPLICATION_DRAFT_STORAGE_KEY);
    } catch (error) {
        return null;
    }
    if (!raw) return null;

    let parsed;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        return null;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;

    // Only the known fields survive, so a tampered store cannot inject an
    // unexpected body field into the resubmission.
    const draft = {};
    DRAFT_FIELDS.forEach((field) => {
        const value = parsed[field];
        if (value === undefined || value === null) return;
        if (typeof value !== 'string' && typeof value !== 'number') return;
        draft[field] = value;
    });

    return Object.keys(draft).length ? draft : null;
};

/**
 * Removes the saved draft.
 */
export const clearDoctorApplicationDraft = () => {
    const storage = getStorage();
    if (!storage) return;
    try {
        storage.removeItem(DOCTOR_APPLICATION_DRAFT_STORAGE_KEY);
    } catch (error) {
        // Nothing to do — the draft is only a convenience.
    }
};

const doctorApplicationDraft = {
    DOCTOR_APPLICATION_DRAFT_STORAGE_KEY,
    DRAFT_FIELDS,
    saveDoctorApplicationDraft,
    readDoctorApplicationDraft,
    clearDoctorApplicationDraft,
};

export default doctorApplicationDraft;
