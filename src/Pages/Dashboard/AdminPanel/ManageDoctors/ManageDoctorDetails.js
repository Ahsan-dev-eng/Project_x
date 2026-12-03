import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Chip,
    CircularProgress,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import PersonSearchIcon from '@mui/icons-material/PersonSearch';
import dayjs from 'dayjs';
import {
    applicationStatusLabel,
    applicationStatusTone,
    describeDoctorApplicationError,
    downloadDoctorCredential,
    getAdminDoctorApplicationById,
} from '../../../../services/doctorApplicationsService';
import DoctorReviewActions from './DoctorReviewActions';

/** A single label/value pair of the detail view. */
const DetailRow = ({ label, value, missing = false }) => (
    <Box sx={{ minWidth: 0 }}>
        <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
        >
            {label}
        </Typography>
        <Typography
            variant="body2"
            sx={{
                fontWeight: 600,
                mt: 0.25,
                wordBreak: 'break-word',
                color: missing ? 'text.disabled' : 'text.primary',
            }}
        >
            {value}
        </Typography>
    </Box>
);

/**
 * Admin — Doctor Application Details (Module 4).
 *
 * A READ-ONLY view of one doctor application plus the secure download of the
 * credential documents that were submitted with it.
 *
 * The backend has no Admin-only detail endpoint, so the application summary
 * comes from the Admin list, which is the only authorised source. The
 * qualification, experience, contact, hospital and location fields are NOT
 * exposed by that endpoint and are therefore shown as unavailable rather than
 * invented.
 *
 * No review action is offered here: approving, rejecting, requesting changes
 * and suspending belong to a later phase.
 */
const ManageDoctorDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [application, setApplication] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notFound, setNotFound] = useState(false);

    const [downloading, setDownloading] = useState({});
    const [downloadError, setDownloadError] = useState('');
    const [downloadNotice, setDownloadNotice] = useState('');

    const loadApplication = useCallback(async () => {
        setLoading(true);
        setError('');
        setNotFound(false);

        try {
            const result = await getAdminDoctorApplicationById(id);
            if (!result) {
                setNotFound(true);
                setApplication(null);
                return null;
            }
            setApplication(result);
            return result;
        } catch (err) {
            setError(
                describeDoctorApplicationError(
                    err,
                    'We could not load this doctor application. Please try again.'
                )
            );
            return null;
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        loadApplication();
    }, [loadApplication]);

    /**
     * Downloads ONE credential document through the authenticated API and
     * hands it to the browser.
     *
     * The object URL is revoked as soon as the browser action has been
     * started, and the success notice is only shown afterwards.
     */
    const handleDownload = async (fileIndex) => {
        // A second request for the same document is ignored while one is in
        // flight.
        if (downloading[fileIndex]) return;

        setDownloading((previous) => ({ ...previous, [fileIndex]: true }));
        setDownloadError('');
        setDownloadNotice('');

        try {
            const { blob, fileName } = await downloadDoctorCredential(id, fileIndex);

            const objectUrl = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = objectUrl;
            link.download = fileName || `credential-${fileIndex + 1}`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(objectUrl);

            // The browser action has now been initiated.
            setDownloadNotice(`Download started for ${link.download}.`);
        } catch (err) {
            setDownloadError(
                describeDoctorApplicationError(
                    err,
                    'We could not download this document. Please try again.'
                )
            );
        } finally {
            setDownloading((previous) => ({ ...previous, [fileIndex]: false }));
        }
    };

    const goBack = () => {
        // The list filters are carried through the navigation so the Admin
        // returns to the same view.
        const state = location.state || {};
        navigate('/dashboard/managedoctors', { state });
    };

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress color="primary" size={60} />
            </Box>
        );
    }

    if (error && !application) {
        return (
            <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                    Back to Manage Doctors
                </Button>
                <Alert severity="error" sx={{ borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>
                        We could not load this doctor application
                    </AlertTitle>
                    {error}
                </Alert>
            </Paper>
        );
    }

    if (notFound) {
        return (
            <Paper sx={{ p: 3, borderRadius: 3 }}>
                <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                    Back to Manage Doctors
                </Button>
                <Alert severity="warning" sx={{ borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>Application not found</AlertTitle>
                    This doctor application is not in the Admin list. It may have been removed.
                </Alert>
            </Paper>
        );
    }

    if (!application) return null;

    const credentialCount = application.credentialCount || 0;
    const isSelfRegistered = application.isSelfRegistration === true;

    return (
        <Box>
            <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                Back to Manage Doctors
            </Button>

            <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mb: 3 }}>
                <Box
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        flexWrap: 'wrap',
                        gap: 2,
                        mb: 3,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                        <PersonSearchIcon color="primary" />
                        <Typography variant="h5" sx={{ fontWeight: 800 }}>
                            {application.name || 'Unnamed doctor'}
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {isSelfRegistered && (
                            <Chip label="Self-registered application" size="small" color="primary" />
                        )}
                        <Chip
                            label={applicationStatusLabel(application.verificationStatus)}
                            color={applicationStatusTone(application.verificationStatus)}
                            size="small"
                            sx={{ fontWeight: 600 }}
                        />
                    </Box>
                </Box>

                {!isSelfRegistered && (
                    <Alert severity="info" sx={{ mb: 3, borderRadius: 3 }}>
                        <AlertTitle sx={{ fontWeight: 700 }}>Catalogue profile</AlertTitle>
                        This doctor profile was created by an administrator and is not a
                        self-registered application. Only the summary below is available and no
                        application credentials were submitted.
                    </Alert>
                )}

                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Application summary
                </Typography>

                <Grid container spacing={3}>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Applicant name" value={application.name || '—'} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Account email" value={application.accountEmail || '—'} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Account role" value={application.accountRole || '—'} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Licence number" value={application.licenseNumber || '—'} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Specialization" value={application.specializations || '—'} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow
                            label="Submitted"
                            value={
                                application.applicationSubmittedAt
                                    ? dayjs(application.applicationSubmittedAt).format('D MMM YYYY')
                                    : '—'
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow
                            label="Verified"
                            value={
                                application.verifiedAt
                                    ? dayjs(application.verifiedAt).format('D MMM YYYY')
                                    : 'Not verified yet'
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow
                            label="Source"
                            value={
                                isSelfRegistered
                                    ? 'Self-registered application'
                                    : 'Catalogue profile'
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Credential documents" value={`${credentialCount} on file`} />
                    </Grid>
                </Grid>

                <Divider sx={{ my: 3 }} />

                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                    Profile details
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                    The Admin list endpoint does not expose the fields below, so they cannot be
                    shown here.
                </Typography>

                <Grid container spacing={3}>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Qualifications" value="Not available" missing />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Years of experience" value="Not available" missing />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Contact" value="Not available" missing />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Hospital / clinic" value="Not available" missing />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <DetailRow label="Location" value="Not available" missing />
                    </Grid>
                </Grid>

                {application.verificationNote && (
                    <>
                        <Divider sx={{ my: 3 }} />
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>
                            Verification note
                        </Typography>
                        <Alert severity="info" sx={{ borderRadius: 3 }}>
                            {application.verificationNote}
                        </Alert>
                    </>
                )}
            </Paper>

            <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                    <DescriptionIcon color="primary" />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        Credential documents
                    </Typography>
                </Box>

                {downloadError && (
                    <Alert severity="error" sx={{ mb: 2, borderRadius: 3 }}>
                        <AlertTitle sx={{ fontWeight: 700 }}>
                            We could not download the document
                        </AlertTitle>
                        {downloadError}
                    </Alert>
                )}

                {downloadNotice && (
                    <Alert severity="success" sx={{ mb: 2, borderRadius: 3 }}>
                        {downloadNotice}
                    </Alert>
                )}

                {!isSelfRegistered ? (
                    <Alert severity="info" sx={{ borderRadius: 3 }}>
                        <AlertTitle sx={{ fontWeight: 700 }}>
                            No application credentials available
                        </AlertTitle>
                        This doctor profile was created by an administrator, so no self-registered
                        application and no application credentials exist for it.
                    </Alert>
                ) : credentialCount === 0 ? (
                    <Alert severity="info" sx={{ borderRadius: 3 }}>
                        <AlertTitle sx={{ fontWeight: 700 }}>No credential documents</AlertTitle>
                        This application was submitted without any credential documents.
                    </Alert>
                ) : (
                    <Stack spacing={1.5}>
                        {Array.from({ length: credentialCount }, (_, fileIndex) => (
                            <Box
                                key={fileIndex}
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: 1.5,
                                    p: 1.5,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 2,
                                }}
                            >
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    Document {fileIndex + 1}
                                </Typography>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    startIcon={<DownloadIcon />}
                                    onClick={() => handleDownload(fileIndex)}
                                    disabled={!!downloading[fileIndex]}
                                >
                                    {downloading[fileIndex] ? 'Downloading…' : 'Download'}
                                </Button>
                            </Box>
                        ))}
                    </Stack>
                )}
            </Paper>

            {/* The review actions are only rendered for a status that has an
                action, and they always confirm before they run. */}
            <Paper sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3 }}>
                <DoctorReviewActions application={application} onVerified={loadApplication} />
            </Paper>
        </Box>
    );
};

export default ManageDoctorDetails;
