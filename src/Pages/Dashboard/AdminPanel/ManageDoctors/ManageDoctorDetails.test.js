import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ManageDoctorDetails from './ManageDoctorDetails';
import AdminRoute from '../../../Shared/AdminRoute/AdminRoute';
import {
    downloadDoctorCredential,
    getAdminDoctorApplicationById,
} from '../../../../services/doctorApplicationsService';

/**
 * The auth state the mocked `useFirebase` hook reports. It is a mutable
 * object so a test can sign an admin in or out before mounting the page.
 */
const authState = {
    admin: true,
    user: { email: 'admin@example.com' },
    isLoading: false,
};

jest.mock('../../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => authState,
}));

jest.mock('../../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    getAdminDoctorApplicationById: jest.fn(),
    downloadDoctorCredential: jest.fn(),
    verifyDoctorApplication: jest.fn(),
    MAX_DOCTOR_VERIFICATION_NOTE_LENGTH: 500,
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    applicationStatusLabel: (status) =>
        ({
            pending: 'Pending review',
            'under-review': 'Under review',
            'requires-changes': 'Changes requested',
            approved: 'Approved',
            rejected: 'Rejected',
            suspended: 'Suspended',
        }[status] || 'Unknown status'),
    applicationStatusTone: (status) =>
        ({
            pending: 'warning',
            'under-review': 'info',
            'requires-changes': 'warning',
            approved: 'success',
            rejected: 'error',
            suspended: 'error',
        }[status] || 'default'),
}));

const application = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    specializations: 'Cardiology',
    userId: 'user-1',
    accountEmail: 'jane@example.com',
    accountRole: 'User',
    verificationStatus: 'pending',
    verifiedAt: null,
    isSelfRegistration: true,
    applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
    verificationNote: '',
    licenseNumber: 'BMDC-1234',
    credentialCount: 2,
    ...overrides,
});

const renderPage = (id = 'doctor-1', initialState) =>
    render(
        <MemoryRouter initialEntries={[{ pathname: `/dashboard/managedoctors/${id}`, state: initialState }]}>
            <Routes>
                <Route
                    path="/dashboard/managedoctors/:id"
                    element={<ManageDoctorDetails />}
                />
                <Route
                    path="/dashboard/managedoctors"
                    element={<div>Manage Doctors list</div>}
                />
            </Routes>
        </MemoryRouter>
    );

let createObjectUrl;
let revokeObjectUrl;
let clickedLinks;

beforeEach(() => {
    jest.clearAllMocks();
    // CRA enables `resetMocks`, so the shared state is restored per test.
    authState.admin = true;
    authState.user = { email: 'admin@example.com' };
    authState.isLoading = false;

    createObjectUrl = jest.fn(() => 'blob:mock-url');
    revokeObjectUrl = jest.fn();
    window.URL.createObjectURL = createObjectUrl;
    window.URL.revokeObjectURL = revokeObjectUrl;

    clickedLinks = [];
    const originalClick = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function mockClick() {
        clickedLinks.push(this);
        // The real click would navigate; the mock keeps jsdom still.
        return undefined;
    };
    originalClick.__mock = true;
});

describe('ManageDoctorDetails rendering', () => {
    test('shows a loading state and then renders the application', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application());

        renderPage();

        expect(screen.getByRole('progressbar')).toBeInTheDocument();

        expect(
            await screen.findByRole('heading', { name: 'Dr Jane Doe' })
        ).toBeInTheDocument();
        expect(getAdminDoctorApplicationById).toHaveBeenCalledWith('doctor-1');
    });

    test('renders every field the Admin list exposes', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(
            application({
                verificationStatus: 'approved',
                verifiedAt: '2026-12-05T00:00:00.000Z',
                verificationNote: 'Credentials verified.',
            })
        );

        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        expect(screen.getByText('jane@example.com')).toBeInTheDocument();
        expect(screen.getByText('User')).toBeInTheDocument();
        expect(screen.getByText('BMDC-1234')).toBeInTheDocument();
        expect(screen.getByText('Cardiology')).toBeInTheDocument();
        expect(screen.getByText('3 Dec 2026')).toBeInTheDocument();
        expect(screen.getByText('5 Dec 2026')).toBeInTheDocument();
        expect(screen.getByText('2 on file')).toBeInTheDocument();
        expect(screen.getByText('Credentials verified.')).toBeInTheDocument();
        expect(screen.getByText('Approved')).toBeInTheDocument();
    });

    test('marks a self-registered application and shows the profile fields as unavailable', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application());

        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        // The label appears both on the chip and on the "Source" row.
        expect(screen.getAllByText('Self-registered application').length).toBe(2);
        expect(screen.getAllByText('Not available').length).toBe(5);
        expect(screen.getByText('Qualifications')).toBeInTheDocument();
        expect(screen.getByText('Years of experience')).toBeInTheDocument();
        expect(screen.getByText('Contact')).toBeInTheDocument();
        expect(screen.getByText('Hospital / clinic')).toBeInTheDocument();
        expect(screen.getByText('Location')).toBeInTheDocument();
    });

    test('distinguishes a legacy catalogue profile from a self-registered application', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(
            application({ isSelfRegistration: false, credentialCount: 0 })
        );

        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        // The label appears both on the alert title and on the "Source" row.
        expect(screen.getAllByText('Catalogue profile').length).toBe(2);
        expect(screen.queryByText('Self-registered application')).not.toBeInTheDocument();
        expect(
            screen.getByText(/no application credentials available/i)
        ).toBeInTheDocument();
    });

    test('shows an error state when the request fails', async () => {
        getAdminDoctorApplicationById.mockRejectedValue({
            response: { status: 500, data: { error: 'Error listing doctor accounts' } },
        });

        renderPage();

        expect(
            await screen.findByText(/we could not load this doctor application/i)
        ).toBeInTheDocument();
        expect(screen.getByText('Error listing doctor accounts')).toBeInTheDocument();
    });

    test('shows a not-found state when the application is not listed', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(null);

        renderPage();

        expect(await screen.findByText(/application not found/i)).toBeInTheDocument();
    });

    test('offers a back navigation to the list', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application());

        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        fireEvent.click(screen.getByRole('button', { name: /back to manage doctors/i }));

        expect(await screen.findByText('Manage Doctors list')).toBeInTheDocument();
    });

    test('delegates the verification controls to the shared review panel', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application());

        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        // The review actions live in the shared DoctorReviewActions panel, which
        // confirms every action before it is applied. The page itself only
        // offers the actions that are valid for the current status.
        expect(screen.getByRole('heading', { name: 'Review actions' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /^approve$/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /request changes/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
        // A pending application cannot be suspended.
        expect(screen.queryByRole('button', { name: /suspend/i })).not.toBeInTheDocument();
    });
});

describe('ManageDoctorDetails credential downloads', () => {
    const openDetails = async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application());
        renderPage();
        await screen.findByRole('heading', { name: 'Dr Jane Doe' });
    };

    test('renders one download control per credential document', async () => {
        await openDetails();

        expect(screen.getByText('Document 1')).toBeInTheDocument();
        expect(screen.getByText('Document 2')).toBeInTheDocument();
        expect(screen.getAllByRole('button', { name: /^download$/i })).toHaveLength(2);
    });

    test('shows an empty state when the application has no credentials', async () => {
        getAdminDoctorApplicationById.mockResolvedValue(application({ credentialCount: 0 }));
        renderPage();

        await screen.findByRole('heading', { name: 'Dr Jane Doe' });

        expect(screen.getByText(/no credential documents/i)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /^download$/i })).not.toBeInTheDocument();
    });

    test('downloads a document with the doctor id and the file index', async () => {
        downloadDoctorCredential.mockResolvedValue({
            blob: new Blob(['%PDF-1.4'], { type: 'application/pdf' }),
            fileName: 'licence.pdf',
        });

        await openDetails();

        const downloadButtons = screen.getAllByRole('button', { name: /^download$/i });
        fireEvent.click(downloadButtons[1]);

        await waitFor(() => expect(downloadDoctorCredential).toHaveBeenCalledTimes(1));
        expect(downloadDoctorCredential).toHaveBeenCalledWith('doctor-1', 1);
    });

    test('hands the blob to the browser and revokes the object url', async () => {
        const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
        downloadDoctorCredential.mockResolvedValue({ blob, fileName: 'licence.pdf' });

        await openDetails();

        fireEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

        await waitFor(() => expect(createObjectUrl).toHaveBeenCalledWith(blob));
        expect(clickedLinks).toHaveLength(1);
        expect(clickedLinks[0].download).toBe('licence.pdf');
        expect(clickedLinks[0].href).toContain('blob:mock-url');
        expect(revokeObjectUrl).toHaveBeenCalledWith('blob:mock-url');
        // The link is removed from the document again.
        expect(document.body.contains(clickedLinks[0])).toBe(false);
    });

    test('falls back to a generated filename when the backend sends none', async () => {
        downloadDoctorCredential.mockResolvedValue({
            blob: new Blob(['x']),
            fileName: '',
        });

        await openDetails();

        fireEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

        await waitFor(() => expect(clickedLinks).toHaveLength(1));
        expect(clickedLinks[0].download).toBe('credential-1');
    });

    test('reports the download only after the browser action was started', async () => {
        downloadDoctorCredential.mockResolvedValue({
            blob: new Blob(['x']),
            fileName: 'licence.pdf',
        });

        await openDetails();

        expect(screen.queryByText(/download started for/i)).not.toBeInTheDocument();

        fireEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

        expect(await screen.findByText(/download started for licence\.pdf/i)).toBeInTheDocument();
    });

    test('shows a per-document loading state and prevents a duplicate request', async () => {
        let resolveDownload;
        downloadDoctorCredential.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveDownload = resolve;
                })
        );

        await openDetails();

        const downloadButtons = screen.getAllByRole('button', { name: /^download$/i });
        fireEvent.click(downloadButtons[0]);

        const loadingButton = await screen.findByRole('button', { name: /downloading/i });
        expect(loadingButton).toBeDisabled();

        // A second click while the download is in flight is ignored.
        fireEvent.click(loadingButton);
        expect(downloadDoctorCredential).toHaveBeenCalledTimes(1);

        resolveDownload({ blob: new Blob(['x']), fileName: 'licence.pdf' });
        await waitFor(() =>
            expect(screen.getByRole('button', { name: /^download$/i })).toBeEnabled()
        );
    });

    test('shows an error when the download is refused', async () => {
        downloadDoctorCredential.mockRejectedValue({
            response: { status: 404, data: { error: 'Credential not found' } },
        });

        await openDetails();

        fireEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

        expect(await screen.findByText(/we could not download the document/i)).toBeInTheDocument();
        expect(screen.getByText('Credential not found')).toBeInTheDocument();
        expect(createObjectUrl).not.toHaveBeenCalled();
    });

    test('never reaches for a public storage url', async () => {
        downloadDoctorCredential.mockResolvedValue({
            blob: new Blob(['x']),
            fileName: 'licence.pdf',
        });

        await openDetails();

        fireEvent.click(screen.getAllByRole('button', { name: /^download$/i })[0]);

        await waitFor(() => expect(clickedLinks).toHaveLength(1));
        expect(clickedLinks[0].href).toContain('blob:');
        expect(clickedLinks[0].href).not.toContain('supabase');
        expect(document.body.innerHTML).not.toContain('supabase');
    });
});

describe('ManageDoctorDetails admin route protection', () => {
    test('is guarded by the shared AdminRoute, which rejects a non-admin', async () => {
        authState.admin = false;
        authState.user = { email: 'user@example.com' };

        render(
            <MemoryRouter initialEntries={['/dashboard/managedoctors/doctor-1']}>
                <Routes>
                    <Route
                        path="/dashboard/managedoctors/:id"
                        element={
                            <AdminRoute>
                                <ManageDoctorDetails />
                            </AdminRoute>
                        }
                    />
                    {/* The AdminRoute redirects to "/", so that route needs a
                        target to avoid a router warning. */}
                    <Route path="/" element={<div>Home</div>} />
                </Routes>
            </MemoryRouter>
        );

        // The AdminRoute redirects a non-admin away, so the page never renders
        // and the application is never requested.
        await waitFor(() => expect(getAdminDoctorApplicationById).not.toHaveBeenCalled());
        expect(
            screen.queryByRole('heading', { name: 'Dr Jane Doe' })
        ).not.toBeInTheDocument();
    });
});
