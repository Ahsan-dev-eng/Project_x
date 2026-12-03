import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DoctorReviewActions, {
    REVIEW_ACTIONS_BY_STATUS,
} from './DoctorReviewActions';
import { verifyDoctorApplication } from '../../../../services/doctorApplicationsService';

jest.mock('../../../../services/notification', () => ({
    __esModule: true,
    default: { fire: jest.fn(() => Promise.resolve()) },
}));

jest.mock('../../../../services/doctorApplicationsService', () => ({
    __esModule: true,
    verifyDoctorApplication: jest.fn(),
    describeDoctorApplicationError: (error, fallback = 'Something went wrong.') =>
        error?.response?.data?.error || error?.message || fallback,
    MAX_DOCTOR_VERIFICATION_NOTE_LENGTH: 500,
}));

const application = (overrides = {}) => ({
    _id: 'doctor-1',
    name: 'Dr Jane Doe',
    accountEmail: 'jane@example.com',
    verificationStatus: 'pending',
    verificationNote: '',
    isSelfRegistration: true,
    credentialCount: 2,
    ...overrides,
});

const renderPanel = (overrides = {}, onVerified = jest.fn()) => {
    const view = render(
        <DoctorReviewActions application={application(overrides)} onVerified={onVerified} />
    );
    return { view, onVerified };
};

const clickAction = (name) => fireEvent.click(screen.getByRole('button', { name }));

const confirmAction = () =>
    fireEvent.click(screen.getByRole('button', { name: /^(yes,|reinstate doctor)/i }));

const typeNote = (text) =>
    fireEvent.change(screen.getByLabelText(/note for the applicant/i), { target: { value: text } });

beforeEach(() => {
    jest.clearAllMocks();
});

describe('DoctorReviewActions visibility', () => {
    test('offers approve, under review, request changes and reject for a pending application', () => {
        renderPanel({ verificationStatus: 'pending' });

        expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /mark as under review/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /request changes/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /suspend/i })).not.toBeInTheDocument();
    });

    test('does not offer "mark as under review" for an under-review application', () => {
        renderPanel({ verificationStatus: 'under-review' });

        expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /request changes/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /under review/i })).not.toBeInTheDocument();
    });

    test('offers approve, under review and reject for a requires-changes application', () => {
        renderPanel({ verificationStatus: 'requires-changes' });

        expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /mark as under review/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /request changes/i })).not.toBeInTheDocument();
    });

    test('offers approve and request changes for a rejected application', () => {
        renderPanel({ verificationStatus: 'rejected' });

        expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /request changes/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reject/i })).not.toBeInTheDocument();
    });

    test('only offers suspend for an approved doctor', () => {
        renderPanel({ verificationStatus: 'approved' });

        expect(screen.getByRole('button', { name: /suspend/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /approve/i })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /reject/i })).not.toBeInTheDocument();
    });

    test('offers reinstate for a suspended doctor', () => {
        renderPanel({ verificationStatus: 'suspended' });

        expect(screen.getByRole('button', { name: /reinstate/i })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /suspend/i })).not.toBeInTheDocument();
    });

    test('offers the same actions for a legacy admin-created profile', () => {
        renderPanel({ verificationStatus: 'pending', isSelfRegistration: false });

        expect(screen.getByRole('button', { name: /approve/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /reject/i })).toBeInTheDocument();
    });

    test('renders nothing for an unknown status', () => {
        const { container } = render(
            <DoctorReviewActions application={application({ verificationStatus: 'unknown' })} />
        );

        expect(container).toBeEmptyDOMElement();
    });

    test('exposes the action policy for every supported status', () => {
        expect(Object.keys(REVIEW_ACTIONS_BY_STATUS).sort()).toEqual([
            'approved',
            'pending',
            'rejected',
            'requires-changes',
            'suspended',
            'under-review',
        ]);
    });
});

describe('DoctorReviewActions behaviour', () => {
    test('asks for a confirmation before approving', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'approved',
            accountRole: 'Doctor',
        });

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/approve/i);

        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(screen.getByText(/approve this doctor application\?/i)).toBeInTheDocument();
        // The consequence of the approval is spelled out.
        expect(screen.getByText(/promoted to the doctor role/i)).toBeInTheDocument();
        expect(verifyDoctorApplication).not.toHaveBeenCalled();
    });

    test('approves with the exact status and an empty note', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'approved',
            accountRole: 'Doctor',
        });
        const { onVerified } = renderPanel({ verificationStatus: 'pending' });

        clickAction(/approve/i);
        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith('doctor-1', 'approved', '');
        await waitFor(() => expect(onVerified).toHaveBeenCalledTimes(1));
    });

    test('marks an application as under review', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'under-review',
        });

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/mark as under review/i);
        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith('doctor-1', 'under-review', '');
    });

    test('requires a note before requesting changes', async () => {
        renderPanel({ verificationStatus: 'pending' });

        clickAction(/request changes/i);
        confirmAction();

        expect(
            await screen.findByText(/please add a note explaining what the applicant has to change/i)
        ).toBeInTheDocument();
        expect(verifyDoctorApplication).not.toHaveBeenCalled();
    });

    test('requests changes with the note the administrator wrote', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'requires-changes',
        });

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/request changes/i);
        typeNote('Please upload your licence certificate.');
        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith(
            'doctor-1',
            'requires-changes',
            'Please upload your licence certificate.'
        );
    });

    test('requires a note before rejecting', async () => {
        renderPanel({ verificationStatus: 'pending' });

        clickAction(/reject/i);
        confirmAction();

        expect(
            await screen.findByText(/please add a note explaining what the applicant has to change/i)
        ).toBeInTheDocument();
        expect(verifyDoctorApplication).not.toHaveBeenCalled();
    });

    test('rejects with the note the administrator wrote', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'rejected',
        });

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/reject/i);
        typeNote('Your licence number could not be verified.');
        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith(
            'doctor-1',
            'rejected',
            'Your licence number could not be verified.'
        );
    });

    test('explains that a suspension removes the doctor access', async () => {
        renderPanel({ verificationStatus: 'approved' });

        clickAction(/suspend/i);

        expect(
            screen.getByText(/loses access to the protected doctor functionality/i)
        ).toBeInTheDocument();
    });

    test('suspends an approved doctor', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'suspended',
        });

        renderPanel({ verificationStatus: 'approved' });

        clickAction(/suspend/i);
        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith('doctor-1', 'suspended', '');
    });

    test('reinstates a suspended doctor by approving it again', async () => {
        verifyDoctorApplication.mockResolvedValue({
            doctorId: 'doctor-1',
            verificationStatus: 'approved',
            accountRole: 'Doctor',
        });

        renderPanel({ verificationStatus: 'suspended' });

        clickAction(/reinstate/i);

        expect(screen.getByText(/reinstate this doctor\?/i)).toBeInTheDocument();
        expect(
            screen.getByText(/can use the protected doctor functionality again/i)
        ).toBeInTheDocument();

        confirmAction();

        await waitFor(() => expect(verifyDoctorApplication).toHaveBeenCalledTimes(1));
        expect(verifyDoctorApplication).toHaveBeenCalledWith('doctor-1', 'approved', '');
    });

    test('shows the current note before it is replaced', async () => {
        renderPanel({ verificationStatus: 'requires-changes', verificationNote: 'Old feedback.' });

        clickAction(/reject/i);

        expect(screen.getByText('Old feedback.')).toBeInTheDocument();
    });

    test('does not submit twice while an action is running', async () => {
        let resolveAction;
        verifyDoctorApplication.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveAction = resolve;
                })
        );

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/approve/i);
        confirmAction();

        const applying = await screen.findByRole('button', { name: /applying/i });
        expect(applying).toBeDisabled();

        fireEvent.click(applying);
        expect(verifyDoctorApplication).toHaveBeenCalledTimes(1);

        resolveAction({ doctorId: 'doctor-1', verificationStatus: 'approved' });
        await waitFor(() =>
            expect(screen.queryByRole('button', { name: /applying/i })).not.toBeInTheDocument()
        );
    });

    test('shows the backend error when the action fails', async () => {
        verifyDoctorApplication.mockRejectedValue({
            response: {
                status: 503,
                data: {
                    error:
                        'Doctor verification requires MongoDB transaction support, which is not available on this deployment. No changes were made.',
                },
            },
        });
        const { onVerified } = renderPanel({ verificationStatus: 'pending' });

        clickAction(/approve/i);
        confirmAction();

        expect(
            await screen.findByText(/requires mongodb transaction support/i)
        ).toBeInTheDocument();
        // The data is NOT refreshed when the action failed.
        expect(onVerified).not.toHaveBeenCalled();
    });

    test('does not update the status before the backend confirms it', async () => {
        let resolveAction;
        verifyDoctorApplication.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveAction = resolve;
                })
        );

        renderPanel({ verificationStatus: 'pending' });

        clickAction(/approve/i);
        confirmAction();

        // The dialog is still open while the request is in flight, so the
        // status was not changed optimistically.
        expect(screen.getByRole('dialog')).toBeInTheDocument();

        resolveAction({ doctorId: 'doctor-1', verificationStatus: 'approved' });
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    });

    test('rejects a note that is longer than the backend allows', async () => {
        renderPanel({ verificationStatus: 'pending' });

        clickAction(/reject/i);
        typeNote('x'.repeat(501));
        confirmAction();

        expect(
            await screen.findByText(/the note must be at most 500 characters/i)
        ).toBeInTheDocument();
        expect(verifyDoctorApplication).not.toHaveBeenCalled();
    });
});
