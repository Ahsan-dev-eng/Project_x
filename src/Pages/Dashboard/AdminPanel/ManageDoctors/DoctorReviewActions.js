import React, { useState } from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import EditNoteIcon from '@mui/icons-material/EditNote';
import HourglassEmptyIcon from '@mui/icons-material/HourglassEmpty';
import BlockIcon from '@mui/icons-material/Block';
import PauseCircleOutlineIcon from '@mui/icons-material/PauseCircleOutline';
import swal from '../../../../services/notification';
import {
    describeDoctorApplicationError,
    MAX_DOCTOR_VERIFICATION_NOTE_LENGTH,
    verifyDoctorApplication,
} from '../../../../services/doctorApplicationsService';

/**
 * The administrator's actions for each application status.
 *
 * The backend performs NO transition check: `PATCH /admin/doctors/:id/verify`
 * accepts every status of DOCTOR_APPLICATION_STATUSES from every current
 * status. The sets below are therefore the frontend's review policy, not a
 * backend restriction. They keep the offered actions meaningful:
 *
 *  - an approved doctor is SUSPENDED rather than "rejected", because only the
 *    approval path touches the account role;
 *  - a suspended doctor is reinstated by approving it again.
 */
export const REVIEW_ACTIONS_BY_STATUS = {
    pending: ['approve', 'under-review', 'requires-changes', 'rejected'],
    'under-review': ['approve', 'requires-changes', 'rejected'],
    'requires-changes': ['approve', 'under-review', 'rejected'],
    rejected: ['approve', 'requires-changes'],
    approved: ['suspended'],
    suspended: ['approve'],
};

/**
 * The description of every action.
 *
 * `consequence` spells out what the action really does on the server, so the
 * confirmation never hides it.
 */
export const REVIEW_ACTION_DETAILS = {
    approve: {
        status: 'approved',
        label: 'Approve',
        icon: CheckCircleOutlineIcon,
        color: 'success',
        requiresNote: false,
        title: 'Approve this doctor application?',
        consequence:
            'The application is marked as approved and the linked MediMart account is promoted to the Doctor role in the same database transaction. The applicant can then use the protected doctor functionality.',
    },
    'under-review': {
        status: 'under-review',
        label: 'Mark as under review',
        icon: HourglassEmptyIcon,
        color: 'primary',
        requiresNote: false,
        title: 'Mark this application as under review?',
        consequence:
            'The application is marked as under review so other administrators know it is being handled. The applicant can still see the status, but the account role is not changed.',
    },
    'requires-changes': {
        status: 'requires-changes',
        label: 'Request changes',
        icon: EditNoteIcon,
        color: 'warning',
        requiresNote: true,
        title: 'Request changes from the applicant?',
        consequence:
            'The applicant is asked to correct the application. They can update the details and resubmit it; the account role is not changed.',
    },
    rejected: {
        status: 'rejected',
        label: 'Reject',
        icon: BlockIcon,
        color: 'error',
        requiresNote: true,
        title: 'Reject this doctor application?',
        consequence:
            'The application is rejected. The applicant may still correct the details and resubmit it, but the account role is not changed.',
    },
    suspended: {
        status: 'suspended',
        label: 'Suspend',
        icon: PauseCircleOutlineIcon,
        color: 'error',
        requiresNote: false,
        title: 'Suspend this doctor?',
        consequence:
            'The doctor loses access to the protected doctor functionality, because only an approved profile may use it. The account itself is not deleted.',
    },
};

/** The label of the approve action depends on the current status. */
const approveLabel = (currentStatus) =>
    currentStatus === 'suspended' ? 'Reinstate' : REVIEW_ACTION_DETAILS.approve.label;

/** The consequence of the approve action depends on the current status. */
const approveConsequence = (currentStatus) =>
    currentStatus === 'suspended'
        ? 'The doctor is reinstated and can use the protected doctor functionality again. The application is marked as approved and the verified date is set to today.'
        : REVIEW_ACTION_DETAILS.approve.consequence;

/**
 * The review panel of the Admin doctor detail page.
 *
 * Every action is confirmed first, the administrator's note is shown in the
 * confirmation, and the status is only ever changed after the backend has
 * confirmed the change.
 */
const DoctorReviewActions = ({ application, onVerified }) => {
    const [pendingAction, setPendingAction] = useState(null);
    const [note, setNote] = useState('');
    const [noteError, setNoteError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [actionError, setActionError] = useState('');

    const currentStatus = application?.verificationStatus;
    const actionKeys = REVIEW_ACTIONS_BY_STATUS[currentStatus] || [];

    const resetDialog = () => {
        setPendingAction(null);
        setNote('');
        setNoteError('');
        setActionError('');
    };

    const openDialog = (actionKey) => {
        setPendingAction(actionKey);
        setNote('');
        setNoteError('');
        setActionError('');
    };

    const handleConfirm = async () => {
        if (!pendingAction || submitting) return;

        const details = REVIEW_ACTION_DETAILS[pendingAction];
        const trimmedNote = note.trim();

        // The note is mandatory for the two actions the applicant has to act
        // on. The backend itself allows an empty note, but an empty note
        // clears the stored feedback and leaves the applicant without any
        // explanation of what to fix.
        if (details.requiresNote && !trimmedNote) {
            setNoteError('Please add a note explaining what the applicant has to change.');
            return;
        }
        if (trimmedNote.length > MAX_DOCTOR_VERIFICATION_NOTE_LENGTH) {
            setNoteError(
                `The note must be at most ${MAX_DOCTOR_VERIFICATION_NOTE_LENGTH} characters.`
            );
            return;
        }

        setSubmitting(true);
        setActionError('');

        try {
            const result = await verifyDoctorApplication(
                application._id,
                details.status,
                trimmedNote
            );

            resetDialog();

            swal.fire({
                title: `${details.label} succeeded`,
                text: `The doctor application is now ${result?.verificationStatus || details.status}.`,
                icon: 'success',
                toast: true,
                timer: 4000,
            });

            // The status is never updated optimistically — the list is only
            // refreshed once the backend has confirmed the change.
            await onVerified?.();
        } catch (error) {
            setActionError(
                describeDoctorApplicationError(
                    error,
                    'We could not update this doctor application. Please try again.'
                )
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (!application || actionKeys.length === 0) return null;

    const details = pendingAction ? REVIEW_ACTION_DETAILS[pendingAction] : null;
    const isReinstate = pendingAction === 'approve' && currentStatus === 'suspended';

    return (
        <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                Review actions
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                Every action is confirmed before it is applied, and the applicant is told what
                changed.
            </Typography>

            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                {actionKeys.map((actionKey) => {
                    const action = REVIEW_ACTION_DETAILS[actionKey];
                    const ActionIcon = action.icon;
                    const label =
                        actionKey === 'approve' ? approveLabel(currentStatus) : action.label;

                    return (
                        <Button
                            key={actionKey}
                            variant="contained"
                            color={action.color}
                            startIcon={<ActionIcon />}
                            onClick={() => openDialog(actionKey)}
                        >
                            {label}
                        </Button>
                    );
                })}
            </Stack>

            <Dialog
                open={Boolean(pendingAction)}
                onClose={submitting ? undefined : resetDialog}
                fullWidth
                maxWidth="sm"
            >
                <DialogTitle sx={{ fontWeight: 700 }}>
                    {isReinstate ? 'Reinstate this doctor?' : details?.title}
                </DialogTitle>
                <DialogContent dividers>
                    <Alert severity="info" sx={{ mb: 2, borderRadius: 3 }}>
                        <AlertTitle sx={{ fontWeight: 700 }}>What happens next</AlertTitle>
                        {isReinstate ? approveConsequence(currentStatus) : details?.consequence}
                    </Alert>

                    {application.verificationNote && (
                        <Alert severity="warning" sx={{ mb: 2, borderRadius: 3 }}>
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                Current note for the applicant
                            </AlertTitle>
                            {application.verificationNote}
                        </Alert>
                    )}

                    {actionError && (
                        <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                We could not update this doctor application
                            </AlertTitle>
                            {actionError}
                        </Alert>
                    )}

                    <TextField
                        fullWidth
                        multiline
                        minRows={3}
                        label={
                            details?.requiresNote
                                ? 'Note for the applicant (required)'
                                : 'Note for the applicant (optional)'
                        }
                        value={note}
                        onChange={(e) => {
                            setNote(e.target.value);
                            if (noteError) setNoteError('');
                        }}
                        error={!!noteError}
                        helperText={
                            noteError ||
                            `The applicant sees this note. ${note.trim().length}/${MAX_DOCTOR_VERIFICATION_NOTE_LENGTH} characters.`
                        }
                        disabled={submitting}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5 }}>
                    <Button onClick={resetDialog} color="inherit" disabled={submitting}>
                        Cancel
                    </Button>
                    <Button
                        onClick={handleConfirm}
                        variant="contained"
                        color={details?.color}
                        disabled={submitting}
                    >
                        {submitting
                            ? 'Applying…'
                            : isReinstate
                              ? 'Reinstate doctor'
                              : `Yes, ${details?.label.toLowerCase()}`}
                    </Button>
                </DialogActions>
            </Dialog>
        </Box>
    );
};

export default DoctorReviewActions;
