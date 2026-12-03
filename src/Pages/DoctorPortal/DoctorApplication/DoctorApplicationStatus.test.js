import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DoctorApplicationStatus from './DoctorApplicationStatus';
import {
    getDoctorApplicationStatus,
    resubmitDoctorApplication,
} from '../../../services/doctorApplicationsService';
import { readDoctorApplicationDraft } from '../../../services/doctorApplicationDraft';

jest.mock('../../../Hooks/useAuth', () => ({
    __esModule: true,
    default: () => ({ user: { email: 'jane@example.com', displayName: 'Dr Jane Doe' } }),
}));

jest.mock('../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(() => Promise.resolve()) },
}));

jest.mock('../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    getDoctorApplicationStatus: jest.fn(),
    resubmitDoctorApplication: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    isNoDoctorApplicationError: (error) =>
        error?.response?.status === 404 &&
        error?.response?.data?.error === 'No doctor application found for this account',
    RESUBMITTABLE_STATUSES: ['requires-changes', 'rejected'],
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

// The local draft supplies the prefill for the resubmission form.
jest.mock('../../../services/doctorApplicationDraft', () => ({
    __esModule: true,
    readDoctorApplicationDraft: jest.fn(),
    saveDoctorApplicationDraft: jest.fn(),
}));

const draft = {
    name: 'Dr Jane Doe',
    licenseNumber: 'BMDC-1234',
    qualifications: 'MBBS, FCPS',
    specializations: 'Cardiology',
    experience: 12,
    contact: '+15550104242',
    hospital: 'MediMart General',
    location: 'Dhaka',
};

// The navigation bar needs the cart context, which this page does not use.
jest.mock('../../Shared/Navigations/Navigations', () => ({
    __esModule: true,
    default: () => <div data-testid="navigations" />,
}));

const statusPayload = (overrides = {}) => ({
    verificationStatus: 'pending',
    applicationSubmittedAt: '2026-12-03T00:00:00.000Z',
    applicationNote: '',
    credentialsSubmitted: true,
    credentialCount: 2,
    ...overrides,
});

const renderPage = () =>
    render(
        <MemoryRouter>
            <DoctorApplicationStatus />
        </MemoryRouter>
    );

beforeEach(() => {
    jest.clearAllMocks();
    // CRA enables `resetMocks`, so the implementation is restored per test.
    readDoctorApplicationDraft.mockReturnValue(draft);
});

describe('DoctorApplicationStatus loading', () => {
    test('shows a loading state and then renders the application', async () => {
        getDoctorApplicationStatus.mockResolvedValue(statusPayload());

        renderPage();

        expect(screen.getByRole('status')).toBeInTheDocument();

        expect(
            await screen.findByRole('heading', { name: /your doctor application/i })
        ).toBeInTheDocument();
        expect(await screen.findByText('Pending review')).toBeInTheDocument();
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(1);
    });

    test('shows the submitted date and the credential count', async () => {
        getDoctorApplicationStatus.mockResolvedValue(statusPayload());

        renderPage();

        expect(await screen.findByText('3 Dec 2026')).toBeInTheDocument();
        expect(screen.getByText(/2 on file/)).toBeInTheDocument();
    });
});

describe('DoctorApplicationStatus status labels', () => {
    const cases = [
        ['pending', 'Pending review'],
        ['under-review', 'Under review'],
        ['requires-changes', 'Changes requested'],
        ['approved', 'Approved'],
        ['rejected', 'Rejected'],
        ['suspended', 'Suspended'],
    ];

    test.each(cases)('renders the %s status', async (verificationStatus, label) => {
        getDoctorApplicationStatus.mockResolvedValue(statusPayload({ verificationStatus }));

        renderPage();

        expect(await screen.findByText(label)).toBeInTheDocument();
    });
});

describe('DoctorApplicationStatus administrator feedback', () => {
    test('renders the feedback note when the administrator left one', async () => {
        getDoctorApplicationStatus.mockResolvedValue(
            statusPayload({
                verificationStatus: 'requires-changes',
                applicationNote: 'Please upload your licence certificate.',
            })
        );

        renderPage();

        expect(
            await screen.findAllByText(/feedback from the administrator/i)
        ).not.toHaveLength(0);
        expect(
            screen.getAllByText('Please upload your licence certificate.').length
        ).toBeGreaterThan(0);
    });

    test('does not render a feedback panel when there is no note', async () => {
        getDoctorApplicationStatus.mockResolvedValue(statusPayload({ applicationNote: '' }));

        renderPage();

        expect(await screen.findByText('Pending review')).toBeInTheDocument();
        expect(screen.queryByText(/feedback from the administrator/i)).not.toBeInTheDocument();
    });
});

describe('DoctorApplicationStatus error handling', () => {
    test('shows an empty state when the applicant has no application', async () => {
        getDoctorApplicationStatus.mockRejectedValue({
            response: {
                status: 404,
                data: { error: 'No doctor application found for this account' },
            },
        });

        renderPage();

        expect(await screen.findByText(/you have not applied yet/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /apply as a doctor/i })).toBeInTheDocument();
    });

    test('shows an error state for a genuine API failure', async () => {
        getDoctorApplicationStatus.mockRejectedValue({
            response: { status: 500, data: { error: 'Error fetching the application status' } },
        });

        renderPage();

        expect(await screen.findByText(/we could not load this information/i)).toBeInTheDocument();
        expect(screen.getByText('Error fetching the application status')).toBeInTheDocument();
    });

    test('does not treat an unrelated 404 as a missing application', async () => {
        getDoctorApplicationStatus.mockRejectedValue({
            response: { status: 404, data: { error: 'Endpoint not found' } },
        });

        renderPage();

        expect(await screen.findByText(/we could not load this information/i)).toBeInTheDocument();
        expect(screen.queryByText(/you have not applied yet/i)).not.toBeInTheDocument();
    });
});

describe('DoctorApplicationStatus refresh', () => {
    test('reloads the application when the refresh button is used', async () => {
        getDoctorApplicationStatus
            .mockResolvedValueOnce(statusPayload())
            .mockResolvedValueOnce(statusPayload({ verificationStatus: 'approved' }));

        renderPage();

        expect(await screen.findByText('Pending review')).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button', { name: /refresh/i }));

        expect(await screen.findByText('Approved')).toBeInTheDocument();
        expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(2);
    });
});

describe('DoctorApplicationStatus resubmission visibility', () => {
    test.each(['requires-changes', 'rejected'])(
        'offers the resubmission form for %s',
        async (verificationStatus) => {
            getDoctorApplicationStatus.mockResolvedValue(statusPayload({ verificationStatus }));

            renderPage();

            expect(
                await screen.findByRole('form', { name: /doctor application resubmission form/i })
            ).toBeInTheDocument();
            expect(
                screen.getByRole('button', { name: /resubmit application/i })
            ).toBeInTheDocument();
        }
    );

    test.each([
        ['pending', 'Pending review'],
        ['under-review', 'Under review'],
        ['approved', 'Approved'],
        ['suspended', 'Suspended'],
    ])('hides the resubmission form for %s', async (verificationStatus, label) => {
        getDoctorApplicationStatus.mockResolvedValue(statusPayload({ verificationStatus }));

        renderPage();

        expect(await screen.findByText(label)).toBeInTheDocument();
        expect(
            screen.queryByRole('form', { name: /doctor application resubmission form/i })
        ).not.toBeInTheDocument();
        expect(
            screen.queryByRole('button', { name: /resubmit application/i })
        ).not.toBeInTheDocument();
    });
});

describe('DoctorApplicationStatus resubmission', () => {
    const openResubmission = async () => {
        getDoctorApplicationStatus.mockResolvedValue(
            statusPayload({
                verificationStatus: 'requires-changes',
                applicationNote: 'Please upload your licence certificate.',
            })
        );

        renderPage();

        return screen.findByRole('form', { name: /doctor application resubmission form/i });
    };

    test('prefills the form with the applicant information', async () => {
        await openResubmission();

        expect(screen.getByLabelText(/full name/i)).toHaveValue('Dr Jane Doe');
        expect(screen.getByLabelText(/licence number/i)).toHaveValue('BMDC-1234');
        expect(screen.getByLabelText(/qualifications/i)).toHaveValue('MBBS, FCPS');
        expect(screen.getByLabelText(/specialization/i)).toHaveValue('Cardiology');
        expect(screen.getByLabelText(/years of experience/i)).toHaveValue(12);
        expect(screen.getByLabelText(/contact phone/i)).toHaveValue('+15550104242');
        expect(screen.getByLabelText(/hospital/i)).toHaveValue('MediMart General');
        expect(screen.getByLabelText(/location/i)).toHaveValue('Dhaka');
    });

    test('shows the administrator feedback inside the resubmission form', async () => {
        await openResubmission();

        expect(screen.getAllByText(/feedback from the administrator/i).length).toBeGreaterThan(0);
        expect(screen.getAllByText('Please upload your licence certificate.').length).toBeGreaterThan(0);
    });

    test('explains that new documents replace the existing ones', async () => {
        await openResubmission();

        expect(screen.getByText(/you currently have 2 documents on file/i)).toBeInTheDocument();
        expect(screen.getByText(/uploading new documents replaces them/i)).toBeInTheDocument();
    });

    test('always sends the current licence number back', async () => {
        resubmitDoctorApplication.mockResolvedValue(statusPayload({ verificationStatus: 'pending' }));

        await openResubmission();

        fireEvent.click(screen.getByRole('button', { name: /resubmit application/i }));

        await waitFor(() => expect(resubmitDoctorApplication).toHaveBeenCalledTimes(1));

        const [application, credentials] = resubmitDoctorApplication.mock.calls[0];
        expect(application.licenseNumber).toBe('BMDC-1234');
        expect(credentials).toEqual([]);
    });

    test('rejects a credential with an unsupported mime type', async () => {
        await openResubmission();

        const input = screen.getByTestId('credential-file-input');
        fireEvent.change(input, {
            target: { files: [new File(['x'], 'notes.txt', { type: 'text/plain' })] },
        });

        expect(
            await screen.findByText(/notes\.txt is not a pdf, jpeg, png or webp file/i)
        ).toBeInTheDocument();
    });

    test('prevents a duplicate resubmission', async () => {
        let resolveResubmission;
        resubmitDoctorApplication.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveResubmission = resolve;
                })
        );

        await openResubmission();

        fireEvent.click(screen.getByRole('button', { name: /resubmit application/i }));

        const button = await screen.findByRole('button', { name: /resubmitting/i });
        expect(button).toBeDisabled();

        fireEvent.click(button);
        expect(resubmitDoctorApplication).toHaveBeenCalledTimes(1);

        await act(async () => {
            resolveResubmission(statusPayload({ verificationStatus: 'pending' }));
        });
    });

    test('refreshes the status after a successful resubmission', async () => {
        getDoctorApplicationStatus
            .mockResolvedValueOnce(statusPayload({ verificationStatus: 'requires-changes' }))
            .mockResolvedValueOnce(statusPayload({ verificationStatus: 'pending' }));
        resubmitDoctorApplication.mockResolvedValue(statusPayload({ verificationStatus: 'pending' }));

        await openResubmission();

        fireEvent.click(screen.getByRole('button', { name: /resubmit application/i }));

        await waitFor(() => expect(getDoctorApplicationStatus).toHaveBeenCalledTimes(2));
        expect(await screen.findByText('Pending review')).toBeInTheDocument();
    });
});
