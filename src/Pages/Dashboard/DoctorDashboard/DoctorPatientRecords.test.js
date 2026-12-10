import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import DoctorPatientRecords from './DoctorPatientRecords';
import {
    downloadDoctorPatientDocument,
    fetchDoctorPatientConsent,
    fetchDoctorPatientRecords,
} from '../../../services/doctorDashboardService';

jest.mock('../../../services/doctorDashboardService', () => ({
    __esModule: true,
    fetchDoctorPatientConsent: jest.fn(),
    fetchDoctorPatientRecords: jest.fn(),
    downloadDoctorPatientDocument: jest.fn(),
    describeDoctorDashboardError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
}));

const CONSENT = {
    _id: 'grant-1',
    patientId: 'patient-1',
    patientName: 'Pat Patient',
    doctorName: 'Dr Jane Doe',
    specialty: 'Cardiology',
    recordScopes: ['history', 'documents'],
    status: 'Active',
    grantedAt: '2026-12-01T00:00:00.000Z',
    expiresOn: '2027-01-01',
    revokedAt: null,
};

const HISTORY = [
    {
        _id: 'history-1',
        condition: 'Seasonal allergic rhinitis',
        diagnosedOn: '2026-05-14',
        status: 'Active',
        treatingDoctor: 'Dr Jane Doe',
        notes: 'Take an antihistamine in the morning.',
    },
];

const DOCUMENTS = [
    {
        _id: 'document-1',
        title: 'Full blood count report',
        category: 'Lab Report',
        fileName: 'fbc-report.pdf',
        mimeType: 'application/pdf',
        size: 245760,
        uploadedAt: '2026-12-02T10:30:00.000Z',
    },
];

const renderPage = (patientId = 'patient-1') =>
    render(
        <MemoryRouter initialEntries={[`/doctor/dashboard/patients/${patientId}/records`]}>
            <Routes>
                <Route
                    path="/doctor/dashboard/patients/:patientId/records"
                    element={<DoctorPatientRecords />}
                />
                <Route
                    path="/doctor/dashboard/patients"
                    element={<div>Patients list</div>}
                />
            </Routes>
        </MemoryRouter>
    );

beforeEach(() => {
    fetchDoctorPatientConsent.mockResolvedValue(CONSENT);
    fetchDoctorPatientRecords.mockResolvedValue([]);
    downloadDoctorPatientDocument.mockResolvedValue('fbc-report.pdf');
});

describe('DoctorPatientRecords consent', () => {
    test('shows a loading state while the consent is loaded', () => {
        fetchDoctorPatientConsent.mockReturnValue(new Promise(() => {}));

        renderPage();

        expect(screen.getByRole('status')).toBeInTheDocument();
        expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    test('loads the consent of the patient of the route', async () => {
        renderPage('patient-42');

        await screen.findByText('Pat Patient');

        expect(fetchDoctorPatientConsent).toHaveBeenCalledWith('patient-42');
    });

    test('offers only the categories the patient granted', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        expect(screen.getByRole('button', { name: 'Medical History' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Medical Documents' })).toBeInTheDocument();
        // These categories were NOT granted, so they are never offered.
        expect(screen.queryByRole('button', { name: 'Health Profile' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Allergies' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Prescriptions' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Consultations' })).toBeNull();
    });

    test('never fetches a record category on its own', async () => {
        renderPage();

        await screen.findByText('Pat Patient');

        expect(fetchDoctorPatientRecords).not.toHaveBeenCalled();
    });

    test('shows the access restricted state when there is no grant', async () => {
        fetchDoctorPatientConsent.mockRejectedValue({
            response: { status: 403, data: { error: 'Access to these patient records has not been granted' } },
        });

        renderPage();

        expect(
            await screen.findByText(/has not been granted/i)
        ).toBeInTheDocument();
        expect(fetchDoctorPatientRecords).not.toHaveBeenCalled();
    });

    test('shows the withdrawn state for a revoked consent', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({
            ...CONSENT,
            status: 'Revoked',
            revokedAt: '2026-12-03T00:00:00.000Z',
        });

        renderPage();

        expect(await screen.findByText(/patient withdrew the access/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Medical History' })).toBeNull();
    });

    test('shows the expired state for an expired consent', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({ ...CONSENT, status: 'Expired' });

        renderPage();

        expect(await screen.findByText(/has expired/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Medical History' })).toBeNull();
    });

    test('shows an error state when the consent request fails', async () => {
        fetchDoctorPatientConsent.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching patient consent' } },
        });

        renderPage();

        expect(
            await screen.findByText('Error fetching patient consent')
        ).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
    });
});

describe('DoctorPatientRecords records', () => {
    test('loads a category only when the doctor selects it', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(HISTORY);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));

        await waitFor(() =>
            expect(fetchDoctorPatientRecords).toHaveBeenCalledWith('patient-1', 'history')
        );
        expect(fetchDoctorPatientRecords).toHaveBeenCalledTimes(1);
    });

    test('renders the fields of the medical history', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(HISTORY);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));

        expect(
            await screen.findByText('Seasonal allergic rhinitis')
        ).toBeInTheDocument();
        expect(screen.getByText('14 May 2026')).toBeInTheDocument();
        expect(screen.getByText('Dr Jane Doe')).toBeInTheDocument();
        expect(
            screen.getByText('Take an antihistamine in the morning.')
        ).toBeInTheDocument();
    });

    test('renders the health profile of the profile scope', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({
            ...CONSENT,
            recordScopes: ['profile'],
        });
        fetchDoctorPatientRecords.mockResolvedValue([
            {
                _id: 'profile-1',
                fullName: 'Test Patient',
                dateOfBirth: '1990-05-14',
                bloodGroup: 'O+',
                gender: 'Female',
                heightCm: 168,
                weightKg: 62,
                emergencyContactName: 'Kin Patient',
                emergencyContactPhone: '+94 11 000 0000',
                address: '1 MediMart Street',
                chronicConditions: 'None',
            },
        ]);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Health Profile' }));

        expect(await screen.findByText('Test Patient')).toBeInTheDocument();
        expect(screen.getByText('O+')).toBeInTheDocument();
        expect(screen.getByText('168 cm')).toBeInTheDocument();
        expect(screen.getByText('62 kg')).toBeInTheDocument();
        expect(screen.getByText('1 MediMart Street')).toBeInTheDocument();
    });

    test('renders the fields of the allergies scope', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({
            ...CONSENT,
            recordScopes: ['allergies'],
        });
        fetchDoctorPatientRecords.mockResolvedValue([
            {
                _id: 'allergy-1',
                allergen: 'Penicillin',
                reaction: 'Rash',
                severity: 'Mild',
                reportedOn: '2026-06-01',
                notes: 'Avoid penicillin.',
            },
        ]);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Allergies' }));

        expect(await screen.findByText('Penicillin')).toBeInTheDocument();
        expect(screen.getByText('Rash')).toBeInTheDocument();
        expect(screen.getByText('Mild')).toBeInTheDocument();
    });

    test('renders the fields of the prescriptions scope', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({
            ...CONSENT,
            recordScopes: ['prescriptions'],
        });
        fetchDoctorPatientRecords.mockResolvedValue([
            {
                _id: 'prescription-1',
                medicine: 'Antihistamine',
                dosage: '10mg',
                frequency: 'Daily',
                duration: '7 days',
                prescribedBy: 'Dr Jane Doe',
                prescribedOn: '2026-05-15',
                status: 'Active',
                notes: 'After food.',
                source: 'Clinic',
            },
        ]);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Prescriptions' }));

        expect(await screen.findByText('Antihistamine')).toBeInTheDocument();
        expect(screen.getByText('10mg')).toBeInTheDocument();
        expect(screen.getByText('Daily')).toBeInTheDocument();
        expect(screen.getByText('Clinic')).toBeInTheDocument();
    });

    test('renders the fields of the consultations scope', async () => {
        fetchDoctorPatientConsent.mockResolvedValue({
            ...CONSENT,
            recordScopes: ['consultations'],
        });
        fetchDoctorPatientRecords.mockResolvedValue([
            {
                _id: 'consultation-1',
                doctor: 'Dr Jane Doe',
                specialty: 'Cardiology',
                consultationDate: '2026-07-02',
                reason: 'Follow up',
                diagnosis: 'Stable',
                notes: 'No change.',
                nextAppointment: '2026-10-02',
                source: 'Clinic',
            },
        ]);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Consultations' }));

        expect(await screen.findByText('Follow up')).toBeInTheDocument();
        expect(screen.getByText('Stable')).toBeInTheDocument();
        expect(screen.getByText('2 Oct 2026')).toBeInTheDocument();
    });

    test('renders the fields of the documents scope', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(DOCUMENTS);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical Documents' }));

        expect(await screen.findByText('Full blood count report')).toBeInTheDocument();
        expect(screen.getByText('Lab Report')).toBeInTheDocument();
        expect(screen.getByText('fbc-report.pdf')).toBeInTheDocument();
        expect(screen.getByText('240.0 KB')).toBeInTheDocument();
    });

    test('shows an empty state for a category without records', async () => {
        fetchDoctorPatientRecords.mockResolvedValue([]);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));

        expect(await screen.findByText('No medical history')).toBeInTheDocument();
    });

    test('shows an error state and retries a failed category', async () => {
        fetchDoctorPatientRecords.mockRejectedValue({
            response: { status: 500, data: { error: 'Error reading patient records' } },
        });

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));

        expect(
            await screen.findByText('Error reading patient records')
        ).toBeInTheDocument();

        fetchDoctorPatientRecords.mockResolvedValue(HISTORY);
        fireEvent.click(screen.getByRole('button', { name: /try again/i }));

        expect(await screen.findByText('Seasonal allergic rhinitis')).toBeInTheDocument();
    });

    test('clears the loaded records when a category request is refused', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(HISTORY);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));
        await screen.findByText('Seasonal allergic rhinitis');

        fetchDoctorPatientRecords.mockRejectedValue({
            response: {
                status: 403,
                data: { error: 'Access to these patient records has not been granted' },
            },
        });
        fetchDoctorPatientConsent.mockResolvedValue({ ...CONSENT, status: 'Revoked' });

        fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

        // The loaded record is gone and the page explains the new state.
        await waitFor(() =>
            expect(screen.queryByText('Seasonal allergic rhinitis')).toBeNull()
        );
        expect(await screen.findByText(/patient withdrew the access/i)).toBeInTheDocument();
    });

    test('does not show the records of a previously selected patient', async () => {
        let resolveFirst;
        fetchDoctorPatientRecords.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveFirst = resolve;
                })
        );

        const { rerender } = render(
            <MemoryRouter initialEntries={['/doctor/dashboard/patients/patient-1/records']}>
                <Routes>
                    <Route
                        path="/doctor/dashboard/patients/:patientId/records"
                        element={<DoctorPatientRecords />}
                    />
                </Routes>
            </MemoryRouter>
        );

        await screen.findByText('Pat Patient');
        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));

        // The doctor selects another patient before the first answer arrives.
        rerender(
            <MemoryRouter initialEntries={['/doctor/dashboard/patients/patient-2/records']}>
                <Routes>
                    <Route
                        path="/doctor/dashboard/patients/:patientId/records"
                        element={<DoctorPatientRecords />}
                    />
                </Routes>
            </MemoryRouter>
        );

        resolveFirst([{ _id: 'old', condition: 'Old patient record' }]);

        await waitFor(() => expect(screen.queryByText('Old patient record')).toBeNull());
    });
});

describe('DoctorPatientRecords documents', () => {
    test('downloads an authorized document', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(DOCUMENTS);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical Documents' }));
        await screen.findByText('Full blood count report');

        fireEvent.click(screen.getByRole('button', { name: 'Download' }));

        await waitFor(() =>
            expect(downloadDoctorPatientDocument).toHaveBeenCalledWith(
                'patient-1',
                'document-1',
                'fbc-report.pdf'
            )
        );
    });

    test('shows an error state when a download fails', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(DOCUMENTS);
        downloadDoctorPatientDocument.mockRejectedValue({
            response: { status: 404, data: { error: 'Document not found' } },
        });

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical Documents' }));
        await screen.findByText('Full blood count report');

        fireEvent.click(screen.getByRole('button', { name: 'Download' }));

        expect(await screen.findByText('Document not found')).toBeInTheDocument();
    });

    test('offers no action that would change a record', async () => {
        fetchDoctorPatientRecords.mockResolvedValue(HISTORY);

        renderPage();
        await screen.findByText('Pat Patient');

        fireEvent.click(screen.getByRole('button', { name: 'Medical History' }));
        await screen.findByText('Seasonal allergic rhinitis');

        ['edit', 'delete', 'add', 'grant', 'revoke', 'save'].forEach((label) => {
            expect(screen.queryByRole('button', { name: new RegExp(label, 'i') })).toBeNull();
        });
    });
});
