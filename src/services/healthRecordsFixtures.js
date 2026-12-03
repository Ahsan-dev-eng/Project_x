/**
 * ============================================================================
 *  TEMPORARY DEVELOPMENT FIXTURES — SAMPLE DATA ONLY (NOT PATIENT DATA)
 * ============================================================================
 *  These records exist only so the Patient Health Record module can be built
 *  and reviewed before the backend health-records endpoints are deployed.
 *
 *  • Every value below is fabricated sample data.
 *  • Nothing here is read from, or written to, a real patient.
 *  • The fixtures are opt-in: they are only used when the environment
 *    variable REACT_APP_HEALTH_RECORDS_FIXTURES is set to "true".
 *  • The UI labels anything sourced from here as sample data.
 *
 *  Delete this file (and the fixture branches in healthRecordsService.js)
 *  once the backend health-records API is live.
 * ============================================================================
 */
import dayjs from 'dayjs';

const isoDaysAgo = (days) => dayjs().subtract(days, 'day').toISOString();
const dateDaysAgo = (days) => dayjs().subtract(days, 'day').format('YYYY-MM-DD');

const buildState = () => ({
    profile: {
        _id: 'sample-profile-001',
        fullName: 'Sample Patient',
        dateOfBirth: '1991-04-18',
        bloodGroup: 'O+',
        gender: 'Female',
        heightCm: 166,
        weightKg: 61,
        emergencyContactName: 'Sample Emergency Contact',
        emergencyContactPhone: '+15550104242',
        address: 'Sample address — replace with your real address',
        chronicConditions: 'Sample note: mild seasonal allergies.',
        updatedAt: isoDaysAgo(9),
    },
    history: [
        {
            _id: 'sample-history-001',
            condition: 'Seasonal allergic rhinitis',
            diagnosedOn: dateDaysAgo(420),
            status: 'Active',
            treatingDoctor: 'Sample Doctor — General Medicine',
            notes: 'Sample record. Managed with over-the-counter antihistamines.',
            createdAt: isoDaysAgo(410),
        },
        {
            _id: 'sample-history-002',
            condition: 'Appendicectomy',
            diagnosedOn: dateDaysAgo(1180),
            status: 'Resolved',
            treatingDoctor: 'Sample Surgeon — General Surgery',
            notes: 'Sample record. Fully recovered.',
            createdAt: isoDaysAgo(1175),
        },
        {
            _id: 'sample-history-003',
            condition: 'Iron deficiency anaemia',
            diagnosedOn: dateDaysAgo(220),
            status: 'Resolved',
            treatingDoctor: 'Sample Doctor — Internal Medicine',
            notes: 'Sample record. Iron levels returned to normal.',
            createdAt: isoDaysAgo(215),
        },
    ],
    allergies: [
        {
            _id: 'sample-allergy-001',
            allergen: 'Penicillin',
            reaction: 'Skin rash',
            severity: 'Moderate',
            reportedOn: dateDaysAgo(900),
            notes: 'Sample record. Flagged during a sample consultation.',
            createdAt: isoDaysAgo(895),
        },
        {
            _id: 'sample-allergy-002',
            allergen: 'Pollen (grass)',
            reaction: 'Sneezing and itchy eyes',
            severity: 'Mild',
            reportedOn: dateDaysAgo(420),
            notes: 'Sample record.',
            createdAt: isoDaysAgo(418),
        },
    ],
    documents: [
        {
            _id: 'sample-document-001',
            title: 'Sample full blood count report',
            category: 'Lab Report',
            fileName: 'sample-full-blood-count.pdf',
            mimeType: 'application/pdf',
            size: 182400,
            uploadedAt: isoDaysAgo(30),
            uploadedBy: 'sample-uploader',
        },
        {
            _id: 'sample-document-002',
            title: 'Sample chest X-ray',
            category: 'Imaging',
            fileName: 'sample-chest-x-ray.pdf',
            mimeType: 'application/pdf',
            size: 921600,
            uploadedAt: isoDaysAgo(95),
            uploadedBy: 'sample-uploader',
        },
        {
            _id: 'sample-document-003',
            title: 'Sample discharge summary',
            category: 'Discharge Summary',
            fileName: 'sample-discharge-summary.pdf',
            mimeType: 'application/pdf',
            size: 245760,
            uploadedAt: isoDaysAgo(180),
            uploadedBy: 'sample-uploader',
        },
    ],
    prescriptions: [
        {
            _id: 'sample-prescription-001',
            medicine: 'Sample Cetirizine 10mg',
            dosage: '10mg',
            frequency: 'Once daily',
            duration: '30 days',
            prescribedBy: 'Sample Doctor — General Medicine',
            prescribedOn: dateDaysAgo(20),
            status: 'Active',
            notes: 'Sample prescription.',
        },
        {
            _id: 'sample-prescription-002',
            medicine: 'Sample Ferrous Sulphate 200mg',
            dosage: '200mg',
            frequency: 'Twice daily',
            duration: '8 weeks',
            prescribedBy: 'Sample Doctor — Internal Medicine',
            prescribedOn: dateDaysAgo(210),
            status: 'Completed',
            notes: 'Sample prescription.',
        },
        {
            _id: 'sample-prescription-003',
            medicine: 'Sample Amoxicillin 500mg',
            dosage: '500mg',
            frequency: 'Three times daily',
            duration: '7 days',
            prescribedBy: 'Sample Doctor — General Medicine',
            prescribedOn: dateDaysAgo(890),
            status: 'Completed',
            notes: 'Sample prescription. Completed the full course.',
        },
    ],
    consultations: [
        {
            _id: 'sample-consultation-001',
            doctor: 'Sample Doctor — General Medicine',
            specialty: 'General Medicine',
            consultationDate: dateDaysAgo(20),
            reason: 'Sample recurring sneezing and itchy eyes.',
            diagnosis: 'Sample diagnosis: seasonal allergic rhinitis.',
            notes: 'Sample consultation note. Review in 4 weeks.',
            nextAppointment: dateDaysAgo(-24),
        },
        {
            _id: 'sample-consultation-002',
            doctor: 'Sample Doctor — Internal Medicine',
            specialty: 'Internal Medicine',
            consultationDate: dateDaysAgo(210),
            reason: 'Sample fatigue and pale skin.',
            diagnosis: 'Sample diagnosis: iron deficiency anaemia.',
            notes: 'Sample consultation note. Bloods requested.',
            nextAppointment: null,
        },
        {
            _id: 'sample-consultation-003',
            doctor: 'Sample Surgeon — General Surgery',
            specialty: 'General Surgery',
            consultationDate: dateDaysAgo(1180),
            reason: 'Sample acute abdominal pain.',
            diagnosis: 'Sample diagnosis: appendicitis.',
            notes: 'Sample consultation note. Surgery completed.',
            nextAppointment: null,
        },
    ],
    accessGrants: [
        {
            _id: 'sample-grant-001',
            doctorId: 'sample-doctor-002',
            doctorName: 'Sample Doctor — Internal Medicine',
            specialty: 'Internal Medicine',
            recordScopes: ['profile', 'history', 'allergies'],
            status: 'Active',
            grantedAt: isoDaysAgo(30),
            expiresOn: dateDaysAgo(-335),
        },
        {
            _id: 'sample-grant-002',
            doctorId: 'sample-doctor-003',
            doctorName: 'Sample Surgeon — General Surgery',
            specialty: 'General Surgery',
            recordScopes: ['history'],
            status: 'Revoked',
            grantedAt: isoDaysAgo(200),
            revokedAt: isoDaysAgo(120),
            expiresOn: null,
        },
    ],
    accessLogs: [
        {
            _id: 'sample-log-001',
            actor: 'Sample Doctor — Internal Medicine',
            actorRole: 'Doctor',
            action: 'Viewed medical history',
            resource: 'Medical history',
            occurredAt: isoDaysAgo(12),
        },
        {
            _id: 'sample-log-002',
            actor: 'Sample Doctor — Internal Medicine',
            actorRole: 'Doctor',
            action: 'Viewed allergies',
            resource: 'Allergies',
            occurredAt: isoDaysAgo(12),
        },
        {
            _id: 'sample-log-003',
            actor: 'Sample Patient',
            actorRole: 'Patient',
            action: 'Granted access',
            resource: 'Medical history, Allergies',
            occurredAt: isoDaysAgo(30),
        },
        {
            _id: 'sample-log-004',
            actor: 'Sample Patient',
            actorRole: 'Patient',
            action: 'Revoked access',
            resource: 'General Surgery',
            occurredAt: isoDaysAgo(120),
        },
    ],
    doctors: [
        {
            id: 'sample-doctor-001',
            name: 'Sample Doctor — General Medicine',
            specialty: 'General Medicine',
        },
        {
            id: 'sample-doctor-002',
            name: 'Sample Doctor — Internal Medicine',
            specialty: 'Internal Medicine',
        },
        {
            id: 'sample-doctor-003',
            name: 'Sample Surgeon — General Surgery',
            specialty: 'General Surgery',
        },
    ],
});

let state = buildState();

const nextId = (prefix) =>
    `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

const nowIso = () => new Date().toISOString();

const replaceById = (collection, id, payload) =>
    collection.map((item) => (item._id === id ? { ...item, ...payload, updatedAt: nowIso() } : item));

/**
 * Read/write access to the in-memory sample records.
 * Nothing is persisted to disk or to any browser storage.
 */
export const healthRecordFixtures = {
    getProfile: () => state.profile,

    saveProfile: (payload) => {
        state.profile = { ...state.profile, ...payload, updatedAt: nowIso() };
        return state.profile;
    },

    getHistory: () => state.history,

    addHistory: (payload) => {
        const entry = { _id: nextId('sample-history'), ...payload, createdAt: nowIso() };
        state.history = [entry, ...state.history];
        return entry;
    },

    updateHistory: (id, payload) => {
        state.history = replaceById(state.history, id, payload);
        return state.history.find((item) => item._id === id) || null;
    },

    removeHistory: (id) => {
        state.history = state.history.filter((item) => item._id !== id);
        return id;
    },

    getAllergies: () => state.allergies,

    addAllergy: (payload) => {
        const entry = { _id: nextId('sample-allergy'), ...payload, createdAt: nowIso() };
        state.allergies = [entry, ...state.allergies];
        return entry;
    },

    updateAllergy: (id, payload) => {
        state.allergies = replaceById(state.allergies, id, payload);
        return state.allergies.find((item) => item._id === id) || null;
    },

    removeAllergy: (id) => {
        state.allergies = state.allergies.filter((item) => item._id !== id);
        return id;
    },

    getDocuments: () => state.documents,

    removeDocument: (id) => {
        state.documents = state.documents.filter((item) => item._id !== id);
        return id;
    },

    getPrescriptions: () => state.prescriptions,

    getConsultations: () => state.consultations,

    getAccessGrants: () => state.accessGrants,

    addAccessGrant: (payload) => {
        const grant = {
            _id: nextId('sample-grant'),
            ...payload,
            status: 'Active',
            grantedAt: nowIso(),
            revokedAt: null,
        };
        state.accessGrants = [grant, ...state.accessGrants];
        state.accessLogs = [
            {
                _id: nextId('sample-log'),
                actor: 'Sample Patient',
                actorRole: 'Patient',
                action: 'Granted access',
                resource: payload.doctorName || 'Doctor',
                occurredAt: nowIso(),
            },
            ...state.accessLogs,
        ];
        return grant;
    },

    revokeAccessGrant: (id) => {
        const grant = state.accessGrants.find((item) => item._id === id);
        state.accessGrants = state.accessGrants.map((item) =>
            item._id === id ? { ...item, status: 'Revoked', revokedAt: nowIso() } : item
        );
        state.accessLogs = [
            {
                _id: nextId('sample-log'),
                actor: 'Sample Patient',
                actorRole: 'Patient',
                action: 'Revoked access',
                resource: grant?.doctorName || 'Doctor',
                occurredAt: nowIso(),
            },
            ...state.accessLogs,
        ];
        return grant || null;
    },

    getAccessLogs: () => state.accessLogs,

    getDoctors: () => state.doctors,

    getOverview: () => {
        const profile = state.profile;
        const trackedFields = [
            'fullName',
            'dateOfBirth',
            'bloodGroup',
            'gender',
            'heightCm',
            'weightKg',
            'emergencyContactName',
            'emergencyContactPhone',
            'address',
        ];
        const filled = profile
            ? trackedFields.filter((key) => profile[key] !== undefined && profile[key] !== '').length
            : 0;

        return {
            profileComplete: Boolean(profile),
            profileCompletion: Math.round((filled / trackedFields.length) * 100),
            counts: {
                medicalHistory: state.history.length,
                allergies: state.allergies.length,
                documents: state.documents.length,
                prescriptions: state.prescriptions.length,
                consultations: state.consultations.length,
                activeAccessGrants: state.accessGrants.filter((grant) => grant.status === 'Active').length,
            },
            lastUpdatedAt: profile?.updatedAt || nowIso(),
        };
    },
};

/** Restores the original sample records. */
export const resetHealthRecordFixtures = () => {
    state = buildState();
};

export default healthRecordFixtures;


