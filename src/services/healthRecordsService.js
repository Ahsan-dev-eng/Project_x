/**
 * ============================================================================
 *  Patient Health Records — dedicated API service layer
 * ============================================================================
 *  Every health-record request lives here so the pages never talk to Axios
 *  directly. The shared `api` instance is reused, which means the existing
 *  authentication interceptor (Firebase ID token / backend session token) and
 *  the existing error normalisation are applied automatically.
 *
 *  Response contract
 *  -----------------
 *  Every exported function resolves to a `{ data, fixture }` envelope:
 *    • `data`    — the payload consumed by the UI.
 *    • `fixture` — `true` when the payload came from the temporary
 *                  development fixtures (sample data) instead of the live
 *                  backend. The UI must label such data as sample data.
 *
 *  Failures reject with the original Axios error so callers can surface
 *  `describeHealthRecordError(error)`.
 *
 *  No health information is ever written to localStorage/sessionStorage.
 * ============================================================================
 */
import api, { getApiErrorMessage } from './api';
import endpoints from './endpoints';
import { healthRecordFixtures } from './healthRecordsFixtures';

/**
 * Sample-data mode. Enabled only when the environment explicitly asks for it:
 *   REACT_APP_HEALTH_RECORDS_FIXTURES=true
 *
 * It exists so the module can be developed and reviewed before the backend
 * health-records endpoints exist. It must never be enabled in production.
 */
export const HEALTH_RECORDS_FIXTURE_MODE =
    String(process.env.REACT_APP_HEALTH_RECORDS_FIXTURES || '').toLowerCase() === 'true';

const FIXTURE_LATENCY = 250;

/** Maximum accepted upload size (10 MB) enforced as a client-side guard. */
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

/** The exact error returned by the backend when the patient has no profile yet. */
export const HEALTH_PROFILE_NOT_FOUND_MESSAGE = 'Health profile not found';

/**
 * Identifies only the backend's explicit "profile has not been created" 404.
 * Other 404 responses can mean a missing route or another genuine failure and
 * must continue through the normal error path.
 */
export const isHealthProfileNotFoundError = (error) =>
    error?.response?.status === 404 &&
    error?.response?.data?.error === HEALTH_PROFILE_NOT_FOUND_MESSAGE;

export const ACCEPTED_DOCUMENT_TYPES = [
    'application/pdf',
    'image/jpeg',
    'image/png',
    'image/webp',
];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Wraps a fixture producer in the standard `{ data, fixture }` envelope. */
const fixtureResult = async (producer) => {
    await wait(FIXTURE_LATENCY);
    return { data: producer(), fixture: true };
};

/** Wraps a live API payload in the standard `{ data, fixture }` envelope. */
const apiResult = (data) => ({ data, fixture: false });

/** Normalises a list response — the backend may return an array or `{ items }`. */
const toList = (payload) => {
    if (Array.isArray(payload)) return payload;
    // The doctor catalogue endpoint returns `{ doctors: [...] }`.
    if (Array.isArray(payload?.doctors)) return payload.doctors;
    if (Array.isArray(payload?.items)) return payload.items;
    if (Array.isArray(payload?.records)) return payload.records;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
};

/**
 * Turns an Axios error into a message that is safe to show to a patient and
 * that hints at the backend dependency when the health-records API is absent.
 */
export const describeHealthRecordError = (
    error,
    fallback = 'Something went wrong. Please try again.'
) => {
    const message = getApiErrorMessage(error, fallback);
    const status = error?.response?.status;

    if (status === 404 || status === 501) {
        return `${message} The health records API is not deployed on the backend yet.`;
    }
    return message;
};

/* ------------------------------------------------------------------ */
/*  Overview                                                          */
/* ------------------------------------------------------------------ */

export const fetchHealthRecordsOverview = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getOverview());
    }
    const { data } = await api.get(endpoints.healthRecordsOverview);
    return apiResult(data);
};

/* ------------------------------------------------------------------ */
/*  Health profile                                                    */
/* ------------------------------------------------------------------ */

export const fetchHealthProfile = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getProfile());
    }

    try {
        const { data } = await api.get(endpoints.healthRecordProfile);
        return apiResult(data);
    } catch (error) {
        // The API contract reserves this exact 404 for a patient who has not
        // created a profile yet. It is an empty state, not an API failure.
        if (isHealthProfileNotFoundError(error)) {
            return apiResult(null);
        }
        throw error;
    }
};

/**
 * Creates or updates the signed-in patient's health profile.
 * The backend resolves the patient from the bearer token — the client never
 * sends a patient identifier.
 */
export const saveHealthProfile = async (payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.saveProfile(payload));
    }
    const { data } = await api.put(endpoints.healthRecordProfile, payload);
    return apiResult(data);
};

/* ------------------------------------------------------------------ */
/*  Medical history                                                   */
/* ------------------------------------------------------------------ */

export const fetchMedicalHistory = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getHistory());
    }
    const { data } = await api.get(endpoints.healthRecordHistory);
    return apiResult(toList(data));
};

export const createMedicalHistoryEntry = async (payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.addHistory(payload));
    }
    const { data } = await api.post(endpoints.healthRecordHistory, payload);
    return apiResult(data);
};

export const updateMedicalHistoryEntry = async (id, payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.updateHistory(id, payload));
    }
    const { data } = await api.put(endpoints.healthRecordHistoryById(id), payload);
    return apiResult(data);
};

export const deleteMedicalHistoryEntry = async (id) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.removeHistory(id));
    }
    const { data } = await api.delete(endpoints.healthRecordHistoryById(id));
    return apiResult(data);
};

/* ------------------------------------------------------------------ */
/*  Allergies                                                         */
/* ------------------------------------------------------------------ */

export const fetchAllergies = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getAllergies());
    }
    const { data } = await api.get(endpoints.healthRecordAllergies);
    return apiResult(toList(data));
};

export const createAllergy = async (payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.addAllergy(payload));
    }
    const { data } = await api.post(endpoints.healthRecordAllergies, payload);
    return apiResult(data);
};

export const updateAllergy = async (id, payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.updateAllergy(id, payload));
    }
    const { data } = await api.put(endpoints.healthRecordAllergyById(id), payload);
    return apiResult(data);
};

export const deleteAllergy = async (id) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.removeAllergy(id));
    }
    const { data } = await api.delete(endpoints.healthRecordAllergyById(id));
    return apiResult(data);
};

/* ------------------------------------------------------------------ */
/*  Medical documents                                                 */
/* ------------------------------------------------------------------ */

export const fetchMedicalDocuments = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getDocuments());
    }
    const { data } = await api.get(endpoints.healthRecordDocuments);
    return apiResult(toList(data));
};

/**
 * Uploads a medical document as multipart/form-data.
 *
 * In sample-data mode no file is transmitted anywhere: the returned payload is
 * flagged with `persisted: false` so the UI can state plainly that the file
 * was not uploaded to a server.
 */
export const uploadMedicalDocument = async (file, metadata, onProgress) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        await wait(FIXTURE_LATENCY);
        return {
            data: {
                _id: `sample-pending-${Date.now()}`,
                title: metadata.title,
                category: metadata.category,
                fileName: file.name,
                mimeType: file.type,
                size: file.size,
                uploadedAt: new Date().toISOString(),
                persisted: false,
            },
            fixture: true,
        };
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', metadata.title);
    formData.append('category', metadata.category);

    const { data } = await api.post(endpoints.healthRecordDocuments, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
            if (!onProgress || !event.total) return;
            onProgress(Math.round((event.loaded / event.total) * 100));
        },
    });

    return apiResult(data);
};

export const deleteMedicalDocument = async (id) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.removeDocument(id));
    }
    const { data } = await api.delete(endpoints.healthRecordDocumentById(id));
    return apiResult(data);
};

/**
 * Downloads a document through the authenticated API so that no public
 * storage URL is ever exposed to the browser.
 */
export const downloadMedicalDocument = async (id, fileName) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        throw new Error('Downloads are unavailable while sample data is active.');
    }

    const response = await api.get(endpoints.healthRecordDocumentDownload(id), {
        responseType: 'blob',
    });

    const blobUrl = window.URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName || 'medical-document';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);

    return apiResult(true);
};

/* ------------------------------------------------------------------ */
/*  Prescriptions and consultations (read-only)                       */
/* ------------------------------------------------------------------ */

export const fetchPrescriptions = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getPrescriptions());
    }
    const { data } = await api.get(endpoints.healthRecordPrescriptions);
    return apiResult(toList(data));
};

export const fetchConsultations = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getConsultations());
    }
    const { data } = await api.get(endpoints.healthRecordConsultations);
    return apiResult(toList(data));
};

/* ------------------------------------------------------------------ */
/*  Access and consent                                                */
/* ------------------------------------------------------------------ */

/** Doctors that a patient may grant access to. */
export const fetchDoctorsForAccess = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getDoctors());
    }

    const { data } = await api.get(endpoints.doctors, { params: { limit: 100 } });
    const doctors = Array.isArray(data) ? data : toList(data);

    return apiResult(
        doctors.map((doctor) => ({
            id: doctor._id || doctor.id,
            name: doctor.name || 'Unnamed doctor',
            specialty: doctor.specialization || doctor.specialty || 'General Medicine',
        }))
    );
};

export const fetchAccessGrants = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getAccessGrants());
    }
    const { data } = await api.get(endpoints.healthRecordAccessGrants);
    return apiResult(toList(data));
};

/** Grants an authorised doctor access to the selected record types. */
export const grantRecordAccess = async (payload) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.addAccessGrant(payload));
    }
    const { data } = await api.post(endpoints.healthRecordAccessGrant, payload);
    return apiResult(data);
};

/** Revokes a previously granted access. */
export const revokeRecordAccess = async (id) => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.revokeAccessGrant(id));
    }
    const { data } = await api.post(endpoints.healthRecordAccessRevoke(id), {});
    return apiResult(data);
};

/** Read-only audit trail of who accessed which record and when. */
export const fetchAccessLogs = async () => {
    if (HEALTH_RECORDS_FIXTURE_MODE) {
        return fixtureResult(() => healthRecordFixtures.getAccessLogs());
    }
    const { data } = await api.get(endpoints.healthRecordAccessLogs);
    return apiResult(toList(data));
};

const healthRecordsService = {
    HEALTH_RECORDS_FIXTURE_MODE,
    HEALTH_PROFILE_NOT_FOUND_MESSAGE,
    isHealthProfileNotFoundError,
    describeHealthRecordError,
    fetchHealthRecordsOverview,
    fetchHealthProfile,
    saveHealthProfile,
    fetchMedicalHistory,
    createMedicalHistoryEntry,
    updateMedicalHistoryEntry,
    deleteMedicalHistoryEntry,
    fetchAllergies,
    createAllergy,
    updateAllergy,
    deleteAllergy,
    fetchMedicalDocuments,
    uploadMedicalDocument,
    deleteMedicalDocument,
    downloadMedicalDocument,
    fetchPrescriptions,
    fetchConsultations,
    fetchDoctorsForAccess,
    fetchAccessGrants,
    grantRecordAccess,
    revokeRecordAccess,
    fetchAccessLogs,
};

export default healthRecordsService;

