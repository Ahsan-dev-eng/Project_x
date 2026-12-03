import api from './api';
import endpoints from './endpoints';
import doctorApplicationsService, {
    ACCEPTED_CREDENTIAL_TYPES,
    APPLICATION_TEXT_FIELDS,
    CREDENTIAL_FIELD_NAME,
    DOCTOR_APPLICATION_STATUSES,
    MAX_CREDENTIAL_FILES,
    MAX_CREDENTIAL_SIZE_BYTES,
    RESUBMITTABLE_STATUSES,
    buildDoctorApplicationFormData,
    describeDoctorApplicationError,
    isNoDoctorApplicationError,
} from './doctorApplicationsService';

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

const makeFile = (name = 'licence.pdf', type = 'application/pdf') =>
    new File(['%PDF-1.4'], name, { type });

beforeEach(() => {
    jest.clearAllMocks();
});

describe('doctor application endpoints', () => {
    test('every Module 4 route is registered', () => {
        expect(endpoints.doctorApplication).toBe('/doctor/application');
        expect(endpoints.doctorApplicationStatus).toBe('/doctor/application/status');
        expect(endpoints.doctorApplicationResubmit).toBe('/doctor/application/resubmit');
        expect(endpoints.adminDoctors).toBe('/admin/doctors');
        expect(endpoints.adminDoctorVerify('abc')).toBe('/admin/doctors/abc/verify');
        expect(endpoints.adminDoctorCredential('abc', 2)).toBe('/admin/doctors/abc/credentials/2');
    });

    test('the current user endpoint is reused rather than duplicated', () => {
        expect(endpoints.currentUser).toBe('/users/me');
    });
});

describe('doctorApplicationsService constants', () => {
    test('mirrors the backend application lifecycle', () => {
        expect(DOCTOR_APPLICATION_STATUSES).toEqual([
            'pending',
            'under-review',
            'requires-changes',
            'approved',
            'rejected',
            'suspended',
        ]);
        expect(RESUBMITTABLE_STATUSES).toEqual(['requires-changes', 'rejected']);
    });

    test('mirrors the backend credential limits', () => {
        expect(MAX_CREDENTIAL_FILES).toBe(5);
        expect(MAX_CREDENTIAL_SIZE_BYTES).toBe(10 * 1024 * 1024);
        expect(ACCEPTED_CREDENTIAL_TYPES).toEqual([
            'application/pdf',
            'image/jpeg',
            'image/png',
            'image/webp',
        ]);
    });

    test('exposes the full module surface', () => {
        [
            'submitDoctorApplication',
            'getDoctorApplicationStatus',
            'resubmitDoctorApplication',
            'getAdminDoctorApplications',
            'verifyDoctorApplication',
            'downloadDoctorCredential',
            'getCurrentUserProfile',
        ].forEach((name) => {
            expect(typeof doctorApplicationsService[name]).toBe('function');
        });
    });
});

describe('buildDoctorApplicationFormData', () => {
    test('sends every application field under its backend name', () => {
        const formData = buildDoctorApplicationFormData({
            name: 'Dr Jane Doe',
            licenseNumber: 'BMDC-1234',
            qualifications: 'MBBS, FCPS',
            specializations: 'Cardiology',
            experience: 12,
            contact: '+15550104242',
            hospital: 'MediMart General',
            location: 'Dhaka',
        });

        expect(formData.get('name')).toBe('Dr Jane Doe');
        expect(formData.get('licenseNumber')).toBe('BMDC-1234');
        expect(formData.get('qualifications')).toBe('MBBS, FCPS');
        expect(formData.get('specializations')).toBe('Cardiology');
        expect(formData.get('experience')).toBe('12');
        expect(formData.get('contact')).toBe('+15550104242');
        expect(formData.get('hospital')).toBe('MediMart General');
        expect(formData.get('location')).toBe('Dhaka');
    });

    test('never sends a field the backend would reject', () => {
        const formData = buildDoctorApplicationFormData({
            name: 'Dr Jane Doe',
            userId: 'should-never-be-sent',
            role: 'Doctor',
            verificationStatus: 'approved',
        });

        expect(formData.get('userId')).toBeNull();
        expect(formData.get('role')).toBeNull();
        expect(formData.get('verificationStatus')).toBeNull();
    });

    test('appends the credentials under the repeated credentials field', () => {
        const first = makeFile('licence.pdf');
        const second = makeFile('degree.png', 'image/png');

        const formData = buildDoctorApplicationFormData({ name: 'Dr Jane Doe' }, [first, second]);

        const credentials = formData.getAll(CREDENTIAL_FIELD_NAME);
        expect(credentials).toHaveLength(2);
        expect(credentials[0]).toBe(first);
        expect(credentials[1]).toBe(second);
    });

    test('accepts a single credential file as well as an array', () => {
        const file = makeFile('licence.pdf');
        const formData = buildDoctorApplicationFormData({ name: 'Dr Jane Doe' }, file);

        const credentials = formData.getAll(CREDENTIAL_FIELD_NAME);
        expect(credentials).toHaveLength(1);
        expect(credentials[0]).toBe(file);
    });

    test('omits fields that were not supplied', () => {
        const formData = buildDoctorApplicationFormData({ name: 'Dr Jane Doe' });

        APPLICATION_TEXT_FIELDS.forEach((field) => {
            if (field === 'name') return;
            expect(formData.get(field)).toBeNull();
        });
    });
});

describe('submitDoctorApplication', () => {
    test('posts the application as multipart form data', async () => {
        api.post.mockResolvedValue({
            data: {
                applicationId: 'app-1',
                verificationStatus: 'pending',
                applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
                credentialsSubmitted: true,
            },
        });

        const file = makeFile('licence.pdf');
        const result = await doctorApplicationsService.submitDoctorApplication(
            { name: 'Dr Jane Doe', licenseNumber: 'BMDC-1234' },
            [file]
        );

        expect(result).toEqual({
            applicationId: 'app-1',
            verificationStatus: 'pending',
            applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
            credentialsSubmitted: true,
        });

        const [url, body, config] = api.post.mock.calls[0];
        expect(url).toBe('/doctor/application');
        expect(body).toBeInstanceOf(FormData);
        expect(body.get('name')).toBe('Dr Jane Doe');
        const credentials = body.getAll(CREDENTIAL_FIELD_NAME);
        expect(credentials).toHaveLength(1);
        expect(credentials[0]).toBe(file);
        expect(typeof config.onUploadProgress).toBe('function');
    });

    test('does not force a multipart content type onto the request', async () => {
        api.post.mockResolvedValue({ data: { applicationId: 'app-1' } });

        await doctorApplicationsService.submitDoctorApplication({ name: 'Dr Jane Doe' });

        const [, , config] = api.post.mock.calls[0];
        // A hand-written `multipart/form-data` header would omit the boundary,
        // so the header is removed and the browser adds it with the boundary.
        expect(config.headers['Content-Type']).toBeUndefined();
    });

    test('reports upload progress as a percentage', async () => {
        api.post.mockResolvedValue({ data: { applicationId: 'app-1' } });
        const onProgress = jest.fn();

        await doctorApplicationsService.submitDoctorApplication(
            { name: 'Dr Jane Doe' },
            [],
            onProgress
        );

        const [, , config] = api.post.mock.calls[0];
        config.onUploadProgress({ loaded: 25, total: 100 });
        expect(onProgress).toHaveBeenCalledWith(25);
    });

    test('propagates API errors unchanged', async () => {
        const error = {
            response: { status: 409, data: { error: 'You already have a doctor application on file' } },
        };
        api.post.mockRejectedValue(error);

        await expect(
            doctorApplicationsService.submitDoctorApplication({ name: 'Dr Jane Doe' })
        ).rejects.toBe(error);
    });
});

describe('getDoctorApplicationStatus', () => {
    test('reads the status of the signed-in applicant', async () => {
        const status = {
            verificationStatus: 'requires-changes',
            applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
            applicationNote: 'Please upload your licence certificate.',
            credentialsSubmitted: true,
            credentialCount: 2,
        };
        api.get.mockResolvedValue({ data: status });

        const result = await doctorApplicationsService.getDoctorApplicationStatus();

        expect(result).toEqual(status);
        expect(api.get).toHaveBeenCalledWith('/doctor/application/status');
    });

    test('propagates a missing-application error', async () => {
        const error = {
            response: { status: 404, data: { error: 'No doctor application found for this account' } },
        };
        api.get.mockRejectedValue(error);

        await expect(doctorApplicationsService.getDoctorApplicationStatus()).rejects.toBe(error);
    });
});

describe('isNoDoctorApplicationError', () => {
    test('recognises the exact no-application 404', () => {
        expect(
            isNoDoctorApplicationError({
                response: {
                    status: 404,
                    data: { error: 'No doctor application found for this account' },
                },
            })
        ).toBe(true);
    });

    test('does not treat another 404 as a missing application', () => {
        expect(
            isNoDoctorApplicationError({
                response: { status: 404, data: { error: 'Endpoint not found' } },
            })
        ).toBe(false);
    });

    test('does not treat another status as a missing application', () => {
        expect(
            isNoDoctorApplicationError({
                response: {
                    status: 500,
                    data: { error: 'No doctor application found for this account' },
                },
            })
        ).toBe(false);
    });
});

describe('resubmitDoctorApplication', () => {
    test('posts the corrected application to the resubmit endpoint', async () => {
        api.post.mockResolvedValue({
            data: { verificationStatus: 'pending', credentialCount: 1 },
        });

        const file = makeFile('licence-v2.pdf');
        await doctorApplicationsService.resubmitDoctorApplication(
            { name: 'Dr Jane Doe', licenseNumber: 'BMDC-1234', experience: 13 },
            [file]
        );

        const [url, body] = api.post.mock.calls[0];
        expect(url).toBe('/doctor/application/resubmit');
        expect(body.get('name')).toBe('Dr Jane Doe');
        expect(body.get('experience')).toBe('13');
        const credentials = body.getAll(CREDENTIAL_FIELD_NAME);
        expect(credentials).toHaveLength(1);
        expect(credentials[0]).toBe(file);
    });

    test('propagates the backend refusal for a non-resubmittable status', async () => {
        const error = {
            response: {
                status: 403,
                data: {
                    error: 'Your application is still awaiting review and cannot be edited yet.',
                    verificationStatus: 'pending',
                },
            },
        };
        api.post.mockRejectedValue(error);

        await expect(
            doctorApplicationsService.resubmitDoctorApplication({
                name: 'Dr Jane Doe',
                licenseNumber: 'BMDC-1234',
            })
        ).rejects.toBe(error);
    });
});

describe('resubmitDoctorApplication licence number guard', () => {
    test('always sends the licence number so the backend cannot unset it', async () => {
        api.post.mockResolvedValue({ data: { verificationStatus: 'pending' } });

        await doctorApplicationsService.resubmitDoctorApplication({
            name: 'Dr Jane Doe',
            licenseNumber: 'BMDC-1234',
        });

        const [, body] = api.post.mock.calls[0];
        expect(body.get('licenseNumber')).toBe('BMDC-1234');
    });

    test('refuses to resubmit without a licence number', async () => {
        await expect(
            doctorApplicationsService.resubmitDoctorApplication({ name: 'Dr Jane Doe' })
        ).rejects.toThrow(/licence number is required/i);

        await expect(
            doctorApplicationsService.resubmitDoctorApplication({
                name: 'Dr Jane Doe',
                licenseNumber: '   ',
            })
        ).rejects.toThrow(/licence number is required/i);

        expect(api.post).not.toHaveBeenCalled();
    });
});

describe('verifyDoctorApplication contract', () => {
    test('sends the exact backend payload', async () => {
        api.patch.mockResolvedValue({
            data: {
                doctorId: 'doctor-1',
                verificationStatus: 'approved',
                verifiedAt: '2026-12-05T00:00:00.000Z',
                accountRole: 'Doctor',
            },
        });

        const result = await doctorApplicationsService.verifyDoctorApplication(
            'doctor-1',
            'approved',
            'Credentials verified.'
        );

        expect(api.patch).toHaveBeenCalledWith('/admin/doctors/doctor-1/verify', {
            status: 'approved',
            note: 'Credentials verified.',
        });
        expect(result.verificationStatus).toBe('approved');
        expect(result.accountRole).toBe('Doctor');
    });

    test('never sends a field the backend would reject', async () => {
        api.patch.mockResolvedValue({ data: { verificationStatus: 'rejected' } });

        await doctorApplicationsService.verifyDoctorApplication('doctor-1', 'rejected', '');

        const [, body] = api.patch.mock.calls[0];
        expect(Object.keys(body).sort()).toEqual(['note', 'status']);
        expect(body.reviewNotes).toBeUndefined();
        expect(body.userId).toBeUndefined();
        expect(body.role).toBeUndefined();
    });

    test('trims the note like the backend does', async () => {
        api.patch.mockResolvedValue({ data: { verificationStatus: 'approved' } });

        await doctorApplicationsService.verifyDoctorApplication(
            'doctor-1',
            'approved',
            '   Welcome aboard.   '
        );

        const [, body] = api.patch.mock.calls[0];
        expect(body.note).toBe('Welcome aboard.');
    });

    test('refuses an unsupported status before the request is made', async () => {
        await expect(
            doctorApplicationsService.verifyDoctorApplication('doctor-1', 'deleted')
        ).rejects.toThrow(/unsupported verification status/i);

        expect(api.patch).not.toHaveBeenCalled();
    });

    test('refuses a note that is longer than the backend allows', async () => {
        await expect(
            doctorApplicationsService.verifyDoctorApplication(
                'doctor-1',
                'approved',
                'x'.repeat(501)
            )
        ).rejects.toThrow(/at most 500 characters/i);

        expect(api.patch).not.toHaveBeenCalled();
    });
});

describe('getAdminDoctorApplications', () => {
    test('reads the admin doctor list', async () => {
        const applications = [
            {
                _id: 'doctor-1',
                name: 'Dr Jane Doe',
                verificationStatus: 'pending',
                verificationNote: '',
                licenseNumber: 'BMDC-1234',
                credentialCount: 2,
            },
        ];
        api.get.mockResolvedValue({ data: applications });

        const result = await doctorApplicationsService.getAdminDoctorApplications();

        expect(result).toEqual(applications);
        expect(api.get).toHaveBeenCalledWith('/admin/doctors');
    });

    test('returns an empty list when the payload is not an array', async () => {
        api.get.mockResolvedValue({ data: {} });

        await expect(doctorApplicationsService.getAdminDoctorApplications()).resolves.toEqual([]);
    });
});

describe('verifyDoctorApplication payload', () => {
    test('sends the review request with the backend note field', async () => {
        api.patch.mockResolvedValue({
            data: {
                doctorId: 'doctor-1',
                verificationStatus: 'approved',
                verifiedAt: '2026-12-03T00:00:00.000Z',
                accountRole: 'Doctor',
            },
        });

        await doctorApplicationsService.verifyDoctorApplication(
            'doctor-1',
            'approved',
            'Credentials verified.'
        );

        const [url, body] = api.patch.mock.calls[0];
        expect(url).toBe('/admin/doctors/doctor-1/verify');
        expect(body).toEqual({ status: 'approved', note: 'Credentials verified.' });
        // The backend rejects unknown body fields, so `reviewNotes` is wrong.
        expect(body.reviewNotes).toBeUndefined();
    });

    test('defaults the note to an empty string', async () => {
        api.patch.mockResolvedValue({ data: { verificationStatus: 'rejected' } });

        await doctorApplicationsService.verifyDoctorApplication('doctor-1', 'rejected');

        const [, body] = api.patch.mock.calls[0];
        expect(body).toEqual({ status: 'rejected', note: '' });
    });

    test('propagates API errors unchanged', async () => {
        const error = {
            response: { status: 404, data: { error: 'Doctor profile not found' } },
        };
        api.patch.mockRejectedValue(error);

        await expect(
            doctorApplicationsService.verifyDoctorApplication('missing', 'approved')
        ).rejects.toBe(error);
    });
});

describe('downloadDoctorCredential', () => {
    test('requests the credential as a blob and never parses it as JSON', async () => {
        const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
        api.get.mockResolvedValue({
            data: blob,
            headers: { 'content-disposition': 'attachment; filename="licence.pdf"' },
        });

        const result = await doctorApplicationsService.downloadDoctorCredential('doctor-1', 0);

        const [url, config] = api.get.mock.calls[0];
        expect(url).toBe('/admin/doctors/doctor-1/credentials/0');
        expect(config.responseType).toBe('blob');
        expect(result.blob).toBe(blob);
        expect(result.fileName).toBe('licence.pdf');
    });

    test('falls back to a generated filename when no disposition header is sent', async () => {
        api.get.mockResolvedValue({ data: new Blob(['x']), headers: {} });

        const result = await doctorApplicationsService.downloadDoctorCredential('doctor-1', 2);

        expect(result.fileName).toBe('credential-3');
    });

    test('propagates download errors so the notification system can report them', async () => {
        const error = {
            response: { status: 404, data: { error: 'Credential not found' } },
        };
        api.get.mockRejectedValue(error);

        await expect(
            doctorApplicationsService.downloadDoctorCredential('doctor-1', 0)
        ).rejects.toBe(error);
    });
});

describe('getCurrentUserProfile', () => {
    test('reads the DB-backed profile of the signed-in user', async () => {
        const profile = {
            _id: 'user-1',
            email: 'jane@example.com',
            name: 'Dr Jane Doe',
            role: 'Doctor',
        };
        api.get.mockResolvedValue({ data: profile });

        const result = await doctorApplicationsService.getCurrentUserProfile();

        expect(result).toEqual(profile);
        expect(api.get).toHaveBeenCalledWith('/users/me');
    });
});

describe('describeDoctorApplicationError', () => {
    test('uses the sanitised message produced by the shared interceptor', () => {
        expect(
            describeDoctorApplicationError({
                userMessage: 'You do not have permission to perform this action.',
            })
        ).toBe('You do not have permission to perform this action.');
    });

    test('uses the backend error payload', () => {
        expect(
            describeDoctorApplicationError({
                response: {
                    status: 409,
                    data: { error: 'A doctor with this license number is already registered' },
                },
            })
        ).toBe('A doctor with this license number is already registered');
    });

    test('falls back to the supplied default', () => {
        expect(describeDoctorApplicationError(null, 'Could not load your application.')).toBe(
            'Could not load your application.'
        );
    });
});
