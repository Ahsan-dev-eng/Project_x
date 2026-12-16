  import api from './api';
import endpoints from './endpoints';
import {
    CONSENT_RECORD_SCOPES,
    DOCTOR_APPOINTMENT_MAX_LIMIT,
    DOCTOR_APPOINTMENT_PAGE_SIZE,
    DOCTOR_APPOINTMENT_SORTS,
    DOCTOR_APPOINTMENT_STATUSES,
    downloadDoctorPatientDocument,
    fetchDoctorAppointment,
    fetchDoctorAppointments,
    fetchDoctorConsentingPatients,
    fetchDoctorPatientConsent,
    fetchDoctorPatientRecords,
    normaliseDoctorAppointment,
    normaliseDoctorPatient,
    parseDownloadFileName,
    safeDownloadFileName,
    removeDoctorProfileImage,
    toProfileUpdatePayload,
    updateDoctorProfile,
    uploadDoctorProfileImage,
    DOCTOR_PROFILE_UPDATE_FIELDS,
    PROFILE_IMAGE_FIELD_NAME,
} from './doctorDashboardService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        patch: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

const rawAppointment = (overrides = {}) => ({
    _id: 'appointment-1',
    doctorId: 'doctor-1',
    userEmail: 'patient@example.com',
    date: '2026-12-03T00:00:00.000Z',
    time: '09:30',
    status: 'Pending',
    appointmentStatus: 'Reserved',
    paymentStatus: 'pending',
    patient: { name: 'Pat Patient', email: 'patient@example.com' },
    ...overrides,
});

const rawPatient = (overrides = {}) => ({
    _id: 'grant-1',
    patientId: 'user-1',
    patientName: 'Pat Patient',
    doctorName: 'Dr Jane Doe',
    specialty: 'Cardiology',
    recordScopes: ['history', 'allergies'],
    status: 'Active',
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresOn: '2027-01-01',
    revokedAt: null,
    ...overrides,
});

beforeEach(() => {
    jest.clearAllMocks();
});

describe('doctor dashboard endpoints', () => {
    test('every doctor dashboard route is registered', () => {
        expect(endpoints.doctorProfile).toBe('/doctor/profile');
        expect(endpoints.doctorDashboardOverview).toBe('/doctor/dashboard/overview');
        expect(endpoints.doctorAppointments).toBe('/doctor/appointments');
        expect(endpoints.doctorAppointmentById('abc')).toBe('/doctor/appointments/abc');
    });

    test('the doctor facing patient routes are registered', () => {
        expect(endpoints.doctorPatients).toBe('/health-records/doctor/patients');
        expect(endpoints.doctorPatientConsent('abc')).toBe(
            '/health-records/doctor/patients/abc/consent'
        );
    });
});

describe('doctor dashboard constants', () => {
    test('mirrors the backend appointment statuses', () => {
        expect(DOCTOR_APPOINTMENT_STATUSES).toEqual(['Pending', 'Paid']);
    });

    test('mirrors the backend sort orders', () => {
        expect(DOCTOR_APPOINTMENT_SORTS).toEqual(['date_asc', 'date_desc']);
    });

    test('mirrors the backend pagination limits', () => {
        expect(DOCTOR_APPOINTMENT_PAGE_SIZE).toBe(10);
        expect(DOCTOR_APPOINTMENT_MAX_LIMIT).toBe(100);
    });

    test('mirrors the backend consent scopes', () => {
        expect(CONSENT_RECORD_SCOPES).toEqual([
            'profile',
            'history',
            'allergies',
            'documents',
            'prescriptions',
            'consultations',
        ]);
    });
});

describe('fetchDoctorAppointments', () => {
    test('requests the doctor appointment list', async () => {
        api.get.mockResolvedValue({ data: { appointments: [], pagination: {} } });

        await fetchDoctorAppointments();

        expect(api.get).toHaveBeenCalledTimes(1);
        expect(api.get).toHaveBeenCalledWith(endpoints.doctorAppointments, { params: {} });
    });

    test('sends every supported query parameter', async () => {
        api.get.mockResolvedValue({ data: { appointments: [], pagination: {} } });

        await fetchDoctorAppointments({
            page: 2,
            limit: 25,
            status: 'Paid',
            startDate: '2026-12-01',
            endDate: '2026-12-31',
            sort: 'date_desc',
        });

        expect(api.get).toHaveBeenCalledWith(endpoints.doctorAppointments, {
            params: {
                page: 2,
                limit: 25,
                status: 'Paid',
                startDate: '2026-12-01',
                endDate: '2026-12-31',
                sort: 'date_desc',
            },
        });
    });

    test('never sends a status the backend does not store', async () => {
        api.get.mockResolvedValue({ data: { appointments: [], pagination: {} } });

        await fetchDoctorAppointments({ status: 'Cancelled' });

        expect(api.get).toHaveBeenCalledWith(endpoints.doctorAppointments, { params: {} });
    });

    test('never sends a sort order the backend does not accept', async () => {
        api.get.mockResolvedValue({ data: { appointments: [], pagination: {} } });

        await fetchDoctorAppointments({ sort: 'patient_name' });

        expect(api.get).toHaveBeenCalledWith(endpoints.doctorAppointments, { params: {} });
    });

    test('never sends a page size above the backend limit', async () => {
        api.get.mockResolvedValue({ data: { appointments: [], pagination: {} } });

        await fetchDoctorAppointments({ limit: 5000 });

        expect(api.get).toHaveBeenCalledWith(endpoints.doctorAppointments, {
            params: { limit: DOCTOR_APPOINTMENT_MAX_LIMIT },
        });
    });

    test('normalises the appointments and the pagination', async () => {
        api.get.mockResolvedValue({
            data: {
                appointments: [rawAppointment()],
                pagination: { page: 2, limit: 10, total: 24, totalPages: 3 },
            },
        });

        const result = await fetchDoctorAppointments();

        expect(result.appointments).toHaveLength(1);
        expect(result.appointments[0]).toEqual({
            _id: 'appointment-1',
            doctorId: 'doctor-1',
            userEmail: 'patient@example.com',
            date: '2026-12-03T00:00:00.000Z',
            time: '09:30',
            status: 'Pending',
            appointmentStatus: 'Reserved',
            bookingStatusLabel: 'Pending',
            paymentStatus: 'pending',
            patient: { name: 'Pat Patient', email: 'patient@example.com' },
        });
        expect(result.pagination).toEqual({ page: 2, limit: 10, total: 24, totalPages: 3 });
    });

    test('survives an unexpected payload', async () => {
        api.get.mockResolvedValue({ data: {} });

        const result = await fetchDoctorAppointments();

        expect(result.appointments).toEqual([]);
        expect(result.pagination).toEqual({
            page: 1,
            limit: DOCTOR_APPOINTMENT_PAGE_SIZE,
            total: 0,
            totalPages: 0,
        });
    });
});

describe('fetchDoctorAppointment', () => {
    test('requests the appointment by its real id', async () => {
        api.get.mockResolvedValue({ data: rawAppointment() });

        await fetchDoctorAppointment('appointment-1');

        expect(api.get).toHaveBeenCalledWith('/doctor/appointments/appointment-1');
    });

    test('normalises the appointment', async () => {
        api.get.mockResolvedValue({ data: rawAppointment({ status: 'Paid' }) });

        const result = await fetchDoctorAppointment('appointment-1');

        expect(result.status).toBe('Paid');
        expect(result.patient).toEqual({ name: 'Pat Patient', email: 'patient@example.com' });
    });
});

describe('fetchDoctorConsentingPatients', () => {
    test('requests the doctor scoped patient list', async () => {
        api.get.mockResolvedValue({ data: [] });

        await fetchDoctorConsentingPatients();

        expect(api.get).toHaveBeenCalledWith(endpoints.doctorPatients);
    });

    test('normalises the consenting patients', async () => {
        api.get.mockResolvedValue({ data: [rawPatient()] });

        const result = await fetchDoctorConsentingPatients();

        expect(result).toHaveLength(1);
        expect(result[0]).toEqual({
            _id: 'grant-1',
            patientId: 'user-1',
            patientName: 'Pat Patient',
            doctorName: 'Dr Jane Doe',
            specialty: 'Cardiology',
            recordScopes: ['history', 'allergies'],
            status: 'Active',
            grantedAt: '2026-12-01T00:00:00.000Z',
            expiresOn: '2027-01-01',
            revokedAt: null,
        });
    });

    test('never exposes a patient email, because the backend sends none', async () => {
        api.get.mockResolvedValue({ data: [rawPatient()] });

        const result = await fetchDoctorConsentingPatients();

        expect(result[0].email).toBeUndefined();
    });

    test('survives an unexpected payload', async () => {
        api.get.mockResolvedValue({ data: { patients: [] } });

        const result = await fetchDoctorConsentingPatients();

        expect(result).toEqual([]);
    });
});


describe('fetchDoctorPatientConsent', () => {
    test('requests the consent of the patient', async () => {
        api.get.mockResolvedValue({ data: { patientId: 'patient-1', status: 'Active' } });

        await fetchDoctorPatientConsent('patient-1');

        expect(api.get).toHaveBeenCalledWith(
            '/health-records/doctor/patients/patient-1/consent'
        );
    });

    test('encodes the patient id', async () => {
        api.get.mockResolvedValue({ data: {} });

        await fetchDoctorPatientConsent('patient/1 id');

        expect(api.get).toHaveBeenCalledWith(
            '/health-records/doctor/patients/patient%2F1%20id/consent'
        );
    });

    test('normalises the consent and keeps only the enforceable scopes', async () => {
        api.get.mockResolvedValue({
            data: {
                patientId: 'patient-1',
                patientName: 'Pat Patient',
                recordScopes: ['history', 'not-a-scope'],
                status: 'Active',
                expiresOn: '2027-01-01',
            },
        });

        const result = await fetchDoctorPatientConsent('patient-1');

        expect(result.recordScopes).toEqual(['history']);
        expect(result.patientName).toBe('Pat Patient');
        expect(result.email).toBeUndefined();
    });
});

describe('fetchDoctorPatientRecords', () => {
    test('requests one category of the patient', async () => {
        api.get.mockResolvedValue({ data: [{ _id: 'record-1' }] });

        const result = await fetchDoctorPatientRecords('patient-1', 'history');

        expect(api.get).toHaveBeenCalledWith(
            '/health-records/doctor/patients/patient-1/records',
            { params: { scope: 'history' } }
        );
        expect(result).toEqual([{ _id: 'record-1' }]);
    });

    test('refuses a scope the backend cannot enforce', async () => {
        await expect(
            fetchDoctorPatientRecords('patient-1', 'everything')
        ).rejects.toThrow('Unsupported record scope');

        expect(api.get).not.toHaveBeenCalled();
    });

    test('survives an unexpected payload', async () => {
        api.get.mockResolvedValue({ data: { records: [] } });

        const result = await fetchDoctorPatientRecords('patient-1', 'history');

        expect(result).toEqual([]);
    });
});

describe('downloadDoctorPatientDocument', () => {
    const createObjectURL = jest.fn();
    const revokeObjectURL = jest.fn();

    beforeEach(() => {
        // CRA enables `resetMocks`, so the implementations are restored here.
        createObjectURL.mockImplementation(() => 'blob:document-1');
        revokeObjectURL.mockImplementation(() => undefined);
        window.URL.createObjectURL = createObjectURL;
        window.URL.revokeObjectURL = revokeObjectURL;
    });

    test('requests the document as a blob', async () => {
        api.get.mockResolvedValue({
            data: new Blob(['bytes']),
            headers: { 'content-disposition': 'attachment; filename="report.pdf"' },
        });

        const fileName = await downloadDoctorPatientDocument('patient-1', 'document-1');

        expect(api.get).toHaveBeenCalledWith(
            '/health-records/doctor/patients/patient-1/documents/document-1/download',
            { responseType: 'blob' }
        );
        expect(fileName).toBe('report.pdf');
    });

    test('uses the fallback name when the backend sends none', async () => {
        api.get.mockResolvedValue({ data: new Blob(['bytes']), headers: {} });

        const fileName = await downloadDoctorPatientDocument(
            'patient-1',
            'document-1',
            'scan.pdf'
        );

        expect(fileName).toBe('scan.pdf');
    });

    test('never lets a path separator into the file name', async () => {
        api.get.mockResolvedValue({
            data: new Blob(['bytes']),
            headers: { 'content-disposition': 'attachment; filename="../../etc/passwd"' },
        });

        const fileName = await downloadDoctorPatientDocument('patient-1', 'document-1');

        expect(fileName).not.toContain('/');
        expect(fileName).not.toContain('\\');
    });

    test('revokes the temporary object url', async () => {
        api.get.mockResolvedValue({
            data: new Blob(['bytes']),
            headers: { 'content-disposition': 'attachment; filename="report.pdf"' },
        });

        await downloadDoctorPatientDocument('patient-1', 'document-1');

        expect(createObjectURL).toHaveBeenCalledTimes(1);
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:document-1');
    });
});

describe('download file name helpers', () => {
    test('reads the plain Content-Disposition form', () => {
        expect(
            parseDownloadFileName('attachment; filename="full blood count.pdf"')
        ).toBe('full blood count.pdf');
    });

    test('reads the encoded Content-Disposition form', () => {
        expect(
            parseDownloadFileName("attachment; filename*=UTF-8''caf%C3%A9%20report.pdf")
        ).toBe('café report.pdf');
    });

    test('returns an empty name for a missing header', () => {
        expect(parseDownloadFileName(undefined)).toBe('');
        expect(parseDownloadFileName('')).toBe('');
    });

    test('falls back for an unsafe name', () => {
        expect(safeDownloadFileName('')).toBe('medical-document');
        expect(safeDownloadFileName(null)).toBe('medical-document');
    });
});

describe('normalisation helpers', () => {
    test('a missing patient becomes null so the UI can show a fallback', () => {
        const result = normaliseDoctorAppointment(rawAppointment({ patient: null }));

        expect(result.patient).toBeNull();
    });

    test('the payment status of the backend is preserved', () => {
        const result = normaliseDoctorAppointment(rawAppointment({ paymentStatus: 'paid' }));

        expect(result.paymentStatus).toBe('paid');
    });

    test('a missing payment status stays unknown, so it is never reported as paid', () => {
        const result = normaliseDoctorAppointment(rawAppointment({ paymentStatus: undefined }));

        expect(result.paymentStatus).toBeNull();
    });

    test('the payment status is never derived from the appointment status', () => {
        const result = normaliseDoctorAppointment(rawAppointment({ status: 'Paid' }));

        expect(result.paymentStatus).toBe('pending');
    });

    test('a patient without scopes becomes an empty list', () => {
        const result = normaliseDoctorPatient(rawPatient({ recordScopes: null }));

        expect(result.recordScopes).toEqual([]);
    });
});

describe('canonical booking status', () => {
    test('a reserved appointment reads Pending', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: 'Reserved' })
        );

        expect(result.appointmentStatus).toBe('Reserved');
        expect(result.bookingStatusLabel).toBe('Pending');
    });

    test('a confirmed appointment reads Booked', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: 'Confirmed' })
        );

        expect(result.appointmentStatus).toBe('Confirmed');
        expect(result.bookingStatusLabel).toBe('Booked');
    });

    test('the remaining lifecycle states keep their own label', () => {
        ['Completed', 'Cancelled', 'Expired'].forEach((appointmentStatus) => {
            const result = normaliseDoctorAppointment(rawAppointment({ appointmentStatus }));

            expect(result.appointmentStatus).toBe(appointmentStatus);
            expect(result.bookingStatusLabel).toBe(appointmentStatus);
        });
    });

    test('a missing canonical status reads Unknown, never a legacy Paid', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: null, status: 'Paid' })
        );

        expect(result.appointmentStatus).toBeNull();
        expect(result.bookingStatusLabel).toBe('Unknown');
    });

    test('an unknown canonical status reads Unknown', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: 'SomethingElse' })
        );

        expect(result.bookingStatusLabel).toBe('Unknown');
    });

    test('the booking label is never derived from the legacy status', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: undefined, status: 'Paid' })
        );

        expect(result.bookingStatusLabel).toBe('Unknown');
        expect(result.bookingStatusLabel).not.toBe('Paid');
    });

    test('the legacy status is preserved for the server side filter', () => {
        const result = normaliseDoctorAppointment(rawAppointment({ status: 'Paid' }));

        expect(result.status).toBe('Paid');
    });

    test('the booking label is never derived from the payment status', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: null, paymentStatus: 'paid' })
        );

        expect(result.paymentStatus).toBe('paid');
        expect(result.bookingStatusLabel).toBe('Unknown');
    });

    test('a paid appointment is not presented as booked', () => {
        const result = normaliseDoctorAppointment(
            rawAppointment({ appointmentStatus: 'Reserved', paymentStatus: 'paid' })
        );

        expect(result.bookingStatusLabel).toBe('Pending');
        expect(result.paymentStatus).toBe('paid');
    });
});

describe('toProfileUpdatePayload', () => {
    const original = {
        name: 'Dr Jane Doe',
        qualifications: 'MBBS, FCPS',
        specializations: 'Cardiology',
        contact: '+15550104242',
        hospital: 'City Hospital',
        location: 'Dhaka',
        department: 'Medicine',
        experience: 12,
        consultation_fee: 45,
    };

    test('lists exactly the nine permitted fields', () => {
        expect(DOCTOR_PROFILE_UPDATE_FIELDS).toEqual([
            'name',
            'qualifications',
            'specializations',
            'contact',
            'hospital',
            'location',
            'department',
            'experience',
            'consultation_fee',
        ]);
    });

    test('sends only the fields the doctor changed', () => {
        const payload = toProfileUpdatePayload(
            {
                ...original,
                name: 'Dr Jane Smith',
                experience: '12',
                consultation_fee: '45',
            },
            original
        );

        expect(payload).toEqual({ name: 'Dr Jane Smith' });
    });

    test('never sends a field outside the whitelist', () => {
        const payload = toProfileUpdatePayload(
            {
                name: 'Dr Jane Doe',
                verificationStatus: 'rejected',
                licenseNumberOnFile: false,
                availability: ['Monday'],
                image: 'https://example.test/photo.jpg',
                profileCompletion: 100,
                _id: 'doctor-1',
            },
            original
        );

        expect(Object.keys(payload)).toEqual([]);
    });

    test('converts the numeric fields into numbers', () => {
        const payload = toProfileUpdatePayload(
            { ...original, experience: '15', consultation_fee: '55.50' },
            original
        );

        expect(payload.experience).toBe(15);
        expect(payload.consultation_fee).toBe(55.5);
    });

    test('treats a differently written but equal value as unchanged', () => {
        const payload = toProfileUpdatePayload(
            { ...original, consultation_fee: '45.00' },
            original
        );

        expect(Object.keys(payload)).toEqual([]);
    });

    test('never clears a numeric field', () => {
        const payload = toProfileUpdatePayload(
            { ...original, experience: '', consultation_fee: '' },
            original
        );

        expect(Object.keys(payload)).toEqual([]);
    });
});

describe('updateDoctorProfile', () => {
    test('requests the profile route with the supplied body', async () => {
        api.put.mockResolvedValue({ data: { name: 'Dr Jane Doe', consultation_fee: 45 } });

        const result = await updateDoctorProfile({ name: 'Dr Jane Doe' });

        expect(api.put).toHaveBeenCalledWith(endpoints.doctorProfile, {
            name: 'Dr Jane Doe',
        });
        expect(result.consultation_fee).toBe(45);
    });

    test('propagates the API error unchanged', async () => {
        const error = { response: { status: 400, data: { error: 'Invalid consultation fee' } } };
        api.put.mockRejectedValue(error);

        await expect(updateDoctorProfile({ consultation_fee: 0 })).rejects.toBe(error);
    });
});

describe('uploadDoctorProfileImage', () => {
    test('posts the photograph as multipart form data under "file"', async () => {
        api.post.mockResolvedValue({ data: { image: 'https://example.test/photo.jpg' } });
        const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });

        const result = await uploadDoctorProfileImage(file);

        expect(api.post).toHaveBeenCalledTimes(1);
        const [url, body, config] = api.post.mock.calls[0];
        expect(url).toBe(endpoints.doctorProfileImage);
        expect(body).toBeInstanceOf(FormData);
        expect(body.get(PROFILE_IMAGE_FIELD_NAME)).toBe(file);
        expect(config.onUploadProgress).toEqual(expect.any(Function));
        expect(result).toEqual({ image: 'https://example.test/photo.jpg' });
    });

    test('reports the upload progress', async () => {
        api.post.mockResolvedValue({ data: { image: 'https://example.test/photo.jpg' } });
        const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
        const onProgress = jest.fn();

        await uploadDoctorProfileImage(file, onProgress);

        const { onUploadProgress } = api.post.mock.calls[0][2];
        onUploadProgress({ loaded: 25, total: 100 });

        expect(onProgress).toHaveBeenCalledWith(25);
    });

    test('propagates the API error unchanged', async () => {
        const error = { response: { status: 413, data: { error: 'File too large' } } };
        api.post.mockRejectedValue(error);
        const file = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });

        await expect(uploadDoctorProfileImage(file)).rejects.toBe(error);
    });
});

describe('removeDoctorProfileImage', () => {
    test('requests the image route with DELETE', async () => {
        api.delete.mockResolvedValue({ data: { image: '' } });

        const result = await removeDoctorProfileImage();

        expect(api.delete).toHaveBeenCalledWith(endpoints.doctorProfileImage);
        expect(result).toEqual({ image: '' });
    });

    test('propagates the API error unchanged', async () => {
        const error = { response: { status: 403, data: { error: 'Not allowed' } } };
        api.delete.mockRejectedValue(error);

        await expect(removeDoctorProfileImage()).rejects.toBe(error);
    });
});

