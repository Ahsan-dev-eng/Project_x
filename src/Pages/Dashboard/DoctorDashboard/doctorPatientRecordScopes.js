/**
 * ============================================================================
 *  Doctor patient records — the scope metadata
 * ============================================================================
 *  Every record category answers with its OWN fields, so the frontend keeps
 *  the field list of each category here instead of guessing it at runtime.
 *
 *  The field lists mirror the EXPLICIT projections of the backend
 *  (`backend/controllers/doctorRecords.js`, `SCOPE_PROJECTIONS`). The
 *  internal bookkeeping fields (`_id`, `createdAt`, `updatedAt`) are
 *  deliberately NOT listed: the id is only used as a React key and for the
 *  document download, and it is never displayed.
 *
 *  Only the six scopes the backend can enforce are described. No additional
 *  scope and no additional API route is invented here.
 * ============================================================================
 */

/** A plain text field. */
const text = (key, label, options = {}) => ({ key, label, ...options });

/** A `YYYY-MM-DD` calendar date. */
const date = (key, label) => ({ key, label, type: 'date' });

/** A timestamp that is shown with its time of day. */
const dateTime = (key, label) => ({ key, label, type: 'datetime' });

/**
 * The record categories, in the order the doctor sees them.
 *
 * `titleField` is the field that names a record. It is absent for the health
 * profile, because a patient has exactly ONE profile.
 */
export const DOCTOR_RECORD_SCOPE_DETAILS = [
    {
        value: 'profile',
        label: 'Health Profile',
        emptyTitle: 'No health profile',
        emptyDescription: 'This patient has not filled in a health profile yet.',
        fields: [
            text('fullName', 'Full name'),
            date('dateOfBirth', 'Date of birth'),
            text('bloodGroup', 'Blood group'),
            text('gender', 'Gender'),
            text('heightCm', 'Height', { suffix: ' cm' }),
            text('weightKg', 'Weight', { suffix: ' kg' }),
            text('emergencyContactName', 'Emergency contact'),
            text('emergencyContactPhone', 'Emergency contact phone'),
            text('address', 'Address', { wide: true }),
            text('chronicConditions', 'Chronic conditions', { wide: true }),
        ],
    },
    {
        value: 'history',
        label: 'Medical History',
        titleField: 'condition',
        emptyTitle: 'No medical history',
        emptyDescription: 'This patient has not shared any medical history.',
        fields: [
            date('diagnosedOn', 'Diagnosed on'),
            text('status', 'Status'),
            text('treatingDoctor', 'Treating doctor'),
            text('notes', 'Notes', { wide: true }),
        ],
    },
    {
        value: 'allergies',
        label: 'Allergies',
        titleField: 'allergen',
        emptyTitle: 'No known allergies',
        emptyDescription: 'This patient has not shared any allergy.',
        fields: [
            text('reaction', 'Reaction'),
            text('severity', 'Severity'),
            date('reportedOn', 'Reported on'),
            text('notes', 'Notes', { wide: true }),
        ],
    },
    {
        value: 'documents',
        label: 'Medical Documents',
        titleField: 'title',
        emptyTitle: 'No medical documents',
        emptyDescription: 'This patient has not shared any medical document.',
        fields: [
            text('category', 'Category'),
            text('fileName', 'File name'),
            text('mimeType', 'Type'),
            text('size', 'Size', { type: 'bytes' }),
            dateTime('uploadedAt', 'Uploaded'),
        ],
    },
    {
        value: 'prescriptions',
        label: 'Prescriptions',
        titleField: 'medicine',
        emptyTitle: 'No prescriptions',
        emptyDescription: 'This patient has not shared any prescription.',
        fields: [
            text('dosage', 'Dosage'),
            text('frequency', 'Frequency'),
            text('duration', 'Duration'),
            text('prescribedBy', 'Prescribed by'),
            date('prescribedOn', 'Prescribed on'),
            text('status', 'Status'),
            text('source', 'Source'),
            text('notes', 'Notes', { wide: true }),
        ],
    },
    {
        value: 'consultations',
        label: 'Consultations',
        titleField: 'doctor',
        emptyTitle: 'No consultations',
        emptyDescription: 'This patient has not shared any consultation.',
        fields: [
            text('specialty', 'Specialty'),
            date('consultationDate', 'Consultation date'),
            text('reason', 'Reason'),
            text('diagnosis', 'Diagnosis'),
            date('nextAppointment', 'Next appointment'),
            text('source', 'Source'),
            text('notes', 'Notes', { wide: true }),
        ],
    },
];

/**
 * The scope metadata of one scope.
 *
 * @param {string} scope the consent scope
 * @returns {object|null} the metadata, or null for an unknown scope
 */
export const doctorRecordScopeDetails = (scope) =>
    DOCTOR_RECORD_SCOPE_DETAILS.find((entry) => entry.value === scope) || null;

/**
 * The display label of a scope.
 *
 * @param {string} scope the consent scope
 * @returns {string} the label
 */
export const doctorRecordScopeLabel = (scope) =>
    doctorRecordScopeDetails(scope)?.label || scope;
