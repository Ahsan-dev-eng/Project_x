import api from './api';
import endpoints from './endpoints';
import healthRecordsService, {
    describeHealthRecordError,
    isHealthProfileNotFoundError,
} from './healthRecordsService';

jest.mock('./api', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
    },
    getApiErrorMessage: (error, fallback = 'Something went wrong. Please try again.') =>
        error?.userMessage || error?.response?.data?.error || error?.message || fallback,
}));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('health record endpoints', () => {
    test('every health record route is registered', () => {
        expect(endpoints.healthRecordsOverview).toBe('/health-records/overview');
        expect(endpoints.healthRecordProfile).toBe('/health-records/profile');
        expect(endpoints.healthRecordHistory).toBe('/health-records/history');
        expect(endpoints.healthRecordHistoryById('abc')).toBe('/health-records/history/abc');
        expect(endpoints.healthRecordAllergies).toBe('/health-records/allergies');
        expect(endpoints.healthRecordAllergyById('abc')).toBe('/health-records/allergies/abc');
        expect(endpoints.healthRecordDocuments).toBe('/health-records/documents');
        expect(endpoints.healthRecordDocumentDownload('abc')).toBe(
            '/health-records/documents/abc/download'
        );
        expect(endpoints.healthRecordPrescriptions).toBe('/health-records/prescriptions');
        expect(endpoints.healthRecordConsultations).toBe('/health-records/consultations');
        expect(endpoints.healthRecordAccessGrants).toBe('/health-records/access/grants');
        expect(endpoints.healthRecordAccessGrant).toBe('/health-records/access/grant');
        expect(endpoints.healthRecordAccessRevoke('abc')).toBe(
            '/health-records/access/grants/abc/revoke'
        );
        expect(endpoints.healthRecordAccessLogs).toBe('/health-records/access/logs');
    });
});

describe('healthRecordsService', () => {
    test('exposes the full module surface', () => {
        [
            'fetchHealthRecordsOverview',
            'fetchHealthProfile',
            'saveHealthProfile',
            'fetchMedicalHistory',
            'createMedicalHistoryEntry',
            'updateMedicalHistoryEntry',
            'deleteMedicalHistoryEntry',
            'fetchAllergies',
            'createAllergy',
            'updateAllergy',
            'deleteAllergy',
            'fetchMedicalDocuments',
            'uploadMedicalDocument',
            'deleteMedicalDocument',
            'downloadMedicalDocument',
            'fetchPrescriptions',
            'fetchConsultations',
            'fetchDoctorsForAccess',
            'fetchAccessGrants',
            'grantRecordAccess',
            'revokeRecordAccess',
            'fetchAccessLogs',
        ].forEach((name) => {
            expect(typeof healthRecordsService[name]).toBe('function');
        });
    });

    test('returns the exact health-profile-not-found 404 as an empty profile', async () => {
        api.get.mockRejectedValue({
            response: {
                status: 404,
                data: { error: 'Health profile not found' },
            },
        });

        await expect(healthRecordsService.fetchHealthProfile()).resolves.toEqual({
            data: null,
            fixture: false,
        });
    });

    test('does not treat other 404 responses as a missing health profile', async () => {
        const error = {
            response: {
                status: 404,
                data: { error: 'Not found' },
            },
        };
        api.get.mockRejectedValue(error);

        await expect(healthRecordsService.fetchHealthProfile()).rejects.toBe(error);
    });

    test('does not treat a successful response without a profile as a 404', async () => {
        api.get.mockResolvedValue({ data: null });

        await expect(healthRecordsService.fetchHealthProfile()).resolves.toEqual({
            data: null,
            fixture: false,
        });
        expect(isHealthProfileNotFoundError({
            response: { status: 404, data: { error: 'Health profile not found' } },
        })).toBe(true);
    });

    test('returns a { data, fixture } envelope for list requests', async () => {
        api.get.mockResolvedValue({ data: [{ _id: 'one' }] });

        const result = await healthRecordsService.fetchMedicalHistory();

        expect(result).toEqual({ data: [{ _id: 'one' }], fixture: false });
        expect(api.get).toHaveBeenCalledWith(endpoints.healthRecordHistory);
    });

    test('normalises wrapped list payloads', async () => {
        api.get.mockResolvedValue({ data: { records: [{ _id: 'one' }] } });

        const result = await healthRecordsService.fetchAllergies();

        expect(result.data).toEqual([{ _id: 'one' }]);
    });

    test('returns an empty list when the payload has no records', async () => {
        api.get.mockResolvedValue({ data: {} });

        const result = await healthRecordsService.fetchPrescriptions();

        expect(result.data).toEqual([]);
    });

    test('sends updates to the record specific endpoint', async () => {
        api.put.mockResolvedValue({ data: { _id: 'abc', condition: 'Asthma' } });

        await healthRecordsService.updateMedicalHistoryEntry('abc', { condition: 'Asthma' });

        expect(api.put).toHaveBeenCalledWith(
            endpoints.healthRecordHistoryById('abc'),
            { condition: 'Asthma' }
        );
    });

    test('deletes a record through the record specific endpoint', async () => {
        api.delete.mockResolvedValue({ data: { deletedCount: 1 } });

        await healthRecordsService.deleteAllergy('xyz');

        expect(api.delete).toHaveBeenCalledWith(endpoints.healthRecordAllergyById('xyz'));
    });

    test('uploads documents as multipart form data', async () => {
        api.post.mockResolvedValue({ data: { _id: 'doc-1' } });

        const file = new File(['sample'], 'report.pdf', { type: 'application/pdf' });
        const progress = jest.fn();

        const result = await healthRecordsService.uploadMedicalDocument(
            file,
            { title: 'Lab report', category: 'Lab Report' },
            progress
        );

        expect(result.fixture).toBe(false);
        const [url, body, config] = api.post.mock.calls[0];
        expect(url).toBe(endpoints.healthRecordDocuments);
        expect(body).toBeInstanceOf(FormData);
        expect(body.get('file')).toBe(file);
        expect(body.get('title')).toBe('Lab report');
        expect(config.headers['Content-Type']).toBe('multipart/form-data');
        expect(typeof config.onUploadProgress).toBe('function');
    });

    test('revokes access through the revoke endpoint', async () => {
        api.post.mockResolvedValue({ data: { status: 'Revoked' } });

        await healthRecordsService.revokeRecordAccess('grant-1');

        expect(api.post).toHaveBeenCalledWith(endpoints.healthRecordAccessRevoke('grant-1'), {});
    });
});

describe('describeHealthRecordError', () => {
    test('hints at the missing backend when the route is not deployed', () => {
        const message = describeHealthRecordError({
            response: { status: 404, data: { error: 'Not found' } },
        });

        expect(message).toContain('Not found');
        expect(message).toContain('not deployed on the backend yet');
    });

    test('returns the sanitised message for other failures', () => {
        expect(
            describeHealthRecordError({ userMessage: 'You do not have permission to do that.' })
        ).toBe('You do not have permission to do that.');
    });

    test('falls back to the supplied default', () => {
        expect(describeHealthRecordError(null, 'Could not load your records.')).toBe(
            'Could not load your records.'
        );
    });
});
