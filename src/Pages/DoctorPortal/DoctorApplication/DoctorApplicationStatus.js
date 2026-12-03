import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Card,
    Chip,
    Container,
    Divider,
    Stack,
    Typography,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import dayjs from 'dayjs';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import RefreshIcon from '@mui/icons-material/Refresh';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import Navigations from '../../Shared/Navigations/Navigations';
import LoadingState from '../../../components/healthRecords/LoadingState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import EmptyState from '../../../components/healthRecords/EmptyState';
import DoctorApplicationResubmitForm from './DoctorApplicationResubmitForm';
import {
    applicationStatusLabel,
    applicationStatusTone,
    describeDoctorApplicationError,
    getDoctorApplicationStatus,
    isNoDoctorApplicationError,
    RESUBMITTABLE_STATUSES,
} from '../../../services/doctorApplicationsService';

/**
 * The applicant-facing explanation of each application status.
 *
 * The wording follows the backend lifecycle documented in
 * `backend/models/index.js` (DOCTOR_APPLICATION_STATUSES) and the
 * resubmission rules in the same file (RESUBMITTABLE_STATUSES).
 *
 * The status LABEL and TONE come from the shared service so the applicant
 * view and the Admin view can never disagree about a status.
 */
export const APPLICATION_STATUS_DESCRIPTIONS = {
    pending:
        'Your application has been received and is waiting for an administrator to review it.',
    'under-review':
        'An administrator is currently reviewing your application and credentials.',
    'requires-changes':
        'An administrator asked you to update your application. Read the feedback below, then resubmit.',
    approved: 'Your application was approved and your MediMart doctor account is active.',
    rejected:
        'Your application was not approved. You can update the details and resubmit it.',
    suspended:
        'Your doctor account has been suspended. Please contact MediMart support for help.',
};

/** The fallback for a status the frontend does not know about. */
const UNKNOWN_STATUS_DESCRIPTION =
    'The application is in a state that MediMart has not published yet.';

/** The label, tone and explanation of a status. */
export const statusDetails = (status) => ({
    label: applicationStatusLabel(status),
    tone: applicationStatusTone(status),
    description: APPLICATION_STATUS_DESCRIPTIONS[status] || UNKNOWN_STATUS_DESCRIPTION,
});

/**
 * Doctor Application Status (Module 4).
 *
 * Shows the applicant where their own application currently stands and, when
 * the backend allows it, lets them correct and resubmit it.
 *
 * The status is read once when the page opens and can be refreshed manually.
 * The project has no established polling pattern, so the page does not poll.
 */
const DoctorApplicationStatus = () => {
    const navigate = useNavigate();
    const [status, setStatus] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [hasApplication, setHasApplication] = useState(true);

    const loadStatus = useCallback(async ({ isRefresh = false } = {}) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }
        setError('');

        try {
            const result = await getDoctorApplicationStatus();
            setStatus(result);
            setHasApplication(true);
            return result;
        } catch (err) {
            // Only the backend's explicit "no application" answer means the
            // applicant has never applied. Every other failure is a real error.
            if (isNoDoctorApplicationError(err)) {
                setHasApplication(false);
                setStatus(null);
                return null;
            }
            setError(
                describeDoctorApplicationError(
                    err,
                    'We could not load your application status. Please try again.'
                )
            );
            return null;
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadStatus();
    }, [loadStatus]);

    const details = statusDetails(status?.verificationStatus);
    const canResubmit = RESUBMITTABLE_STATUSES.includes(status?.verificationStatus);

    return (
        <>
            <Navigations />
            <Box sx={{ backgroundColor: 'background.default', py: { xs: 3, md: 6 } }}>
                <Container maxWidth="md">
                    <Box sx={{ textAlign: 'center', mb: 4 }}>
                        <Box
                            sx={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 64,
                                height: 64,
                                borderRadius: '50%',
                                bgcolor: 'rgba(15, 118, 110, 0.1)',
                                color: 'primary.main',
                                mb: 1.5,
                            }}
                        >
                            <AssignmentTurnedInIcon sx={{ fontSize: 34 }} />
                        </Box>
                        <Typography
                            variant="h4"
                            sx={{
                                fontWeight: 800,
                                color: 'primary.main',
                                textTransform: 'uppercase',
                                letterSpacing: 1,
                            }}
                        >
                            Your Doctor Application
                        </Typography>
                        <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{ mt: 1, maxWidth: 560, mx: 'auto' }}
                        >
                            Track where your application stands and send it for review again when an
                            administrator asks you to.
                        </Typography>
                    </Box>

                    {loading && <LoadingState label="Loading your application status…" />}

                    {!loading && !hasApplication && (
                        <EmptyState
                            icon={<MedicalServicesIcon />}
                            title="You have not applied yet"
                            description="You do not have a doctor application on file. Start an application to join the MediMart doctor directory."
                            actionLabel="Apply as a doctor"
                            actionIcon={<MedicalServicesIcon />}
                            onAction={() => navigate('/doctor/apply')}
                        />
                    )}

                    {!loading && hasApplication && error && !status && (
                        <ErrorState
                            message={error}
                            onRetry={() => loadStatus({ isRefresh: true })}
                            retryLabel="Try again"
                        />
                    )}

                    {!loading && hasApplication && status && (
                        <>
                            <Card
                                sx={{
                                    p: { xs: 2.5, sm: 3.5 },
                                    borderRadius: 4,
                                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                                }}
                            >
                                <Stack
                                    direction={{ xs: 'column', sm: 'row' }}
                                    justifyContent="space-between"
                                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                                    spacing={2}
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Chip
                                            label={details.label}
                                            color={details.tone}
                                            size="small"
                                            sx={{ fontWeight: 700, mb: 1.5 }}
                                        />
                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                            sx={{ maxWidth: 520 }}
                                        >
                                            {details.description}
                                        </Typography>
                                    </Box>
                                    <Button
                                        variant="outlined"
                                        startIcon={<RefreshIcon />}
                                        onClick={() => loadStatus({ isRefresh: true })}
                                        disabled={refreshing}
                                        sx={{ flexShrink: 0 }}
                                    >
                                        {refreshing ? 'Refreshing…' : 'Refresh'}
                                    </Button>
                                </Stack>

                                {error && (
                                    <Alert severity="error" sx={{ mt: 3, borderRadius: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>
                                            We could not refresh your application
                                        </AlertTitle>
                                        {error}
                                    </Alert>
                                )}

                                <Divider sx={{ my: 3 }} />

                                <Stack
                                    direction={{ xs: 'column', sm: 'row' }}
                                    spacing={{ xs: 2, sm: 5 }}
                                    divider={
                                        <Divider
                                            orientation="vertical"
                                            flexItem
                                            sx={{ display: { xs: 'none', sm: 'block' } }}
                                        />
                                    }
                                >
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                            sx={{
                                                textTransform: 'uppercase',
                                                letterSpacing: 0.6,
                                            }}
                                        >
                                            Submitted
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
                                            {status.applicationSubmittedAt
                                                ? dayjs(status.applicationSubmittedAt).format('D MMM YYYY')
                                                : 'Not recorded'}
                                        </Typography>
                                    </Box>
                                    <Box sx={{ minWidth: 0 }}>
                                        <Typography
                                            variant="caption"
                                            color="text.secondary"
                                            sx={{
                                                textTransform: 'uppercase',
                                                letterSpacing: 0.6,
                                            }}
                                        >
                                            Credential documents
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
                                            {status.credentialCount || 0} on file
                                        </Typography>
                                    </Box>
                                </Stack>

                                {status.applicationNote && (
                                    <Alert severity="info" sx={{ mt: 3, borderRadius: 3 }}>
                                        <AlertTitle sx={{ fontWeight: 700 }}>
                                            Feedback from the administrator
                                        </AlertTitle>
                                        {status.applicationNote}
                                    </Alert>
                                )}
                            </Card>

                            {canResubmit && (
                                <Box sx={{ mt: 4 }}>
                                    <DoctorApplicationResubmitForm
                                        status={status}
                                        onResubmitted={() => loadStatus({ isRefresh: true })}
                                    />
                                </Box>
                            )}
                        </>
                    )}
                </Container>
            </Box>
        </>
    );
};

export default DoctorApplicationStatus;
