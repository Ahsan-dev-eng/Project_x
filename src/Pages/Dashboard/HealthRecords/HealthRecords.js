import React from 'react';
import { Alert, AlertTitle, Box, Button, CircularProgress, Typography } from '@mui/material';
import { Navigate, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../../components/layout/DashboardLayout';
import MarketplaceFooter from '../../Shared/Footer/MarketplaceFooter';
import useAuth from '../../../Hooks/useAuth';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import ReportIcon from '@mui/icons-material/Report';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import EventNoteIcon from '@mui/icons-material/EventNote';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import HealthRecordsOverview from './HealthRecordsOverview';
import PatientHealthProfile from './PatientHealthProfile';
import MedicalHistory from './MedicalHistory';
import AllergyManagement from './AllergyManagement';
import MedicalDocumentManagement from './MedicalDocumentManagement';
import PrescriptionHistory from './PrescriptionHistory';
import ConsultationHistory from './ConsultationHistory';
import AccessConsentManagement from './AccessConsentManagement';

const BASE_PATH = '/dashboard/records';

/**
 * The doctor verification statuses the backend can return.
 *
 * The source of truth is `DOCTOR_APPLICATION_STATUSES` in
 * `src/services/doctorApplicationsService.js`. Any value outside this list
 * is an answer the frontend cannot interpret, so it is treated as
 * "unavailable" instead of "not approved".
 */
const KNOWN_DOCTOR_VERIFICATION_STATUSES = [
    'pending',
    'under-review',
    'requires-changes',
    'approved',
    'rejected',
    'suspended',
];

/**
 * The page shown when an account may not read the patient health records.
 *
 * The records belong to the signed-in patient, so only a fully resolved
 * `User` may open them. Every other role is refused here, and the refusal
 * never reveals any record content.
 */
const HealthRecordsAccessDenied = ({ onNavigate, destination }) => (
    <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
        <Alert severity="warning" sx={{ borderRadius: 3 }}>
            <AlertTitle sx={{ fontWeight: 700 }}>Access denied</AlertTitle>
            <Typography variant="body2" sx={{ mb: destination ? 2 : 0 }}>
                Health records are available to patients only.
            </Typography>
            {destination && (
                <Button variant="contained" onClick={() => onNavigate(destination, { replace: true })}>
                    View my application
                </Button>
            )}
        </Alert>
    </Box>
);

/**
 * Patient Health Record Management shell.
 *
 * Reuses the existing dashboard layout so the module inherits the established
 * MediMart navigation, responsive drawer and theme. Only the module menu is
 * new — no second dashboard or authentication system is introduced.
 */
const HealthRecords = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        admin,
        role,
        isLoading,
        profileLoaded,
        profileError,
        profileLoading,
        retryProfile,
        doctorVerificationStatus,
        doctorVerificationLoading,
        doctorVerificationError,
        refreshDoctorVerification,
    } = useAuth();

    // ------------------------------------------------------------------
    // Authentication and authorization gate
    // ------------------------------------------------------------------
    // The health records belong to the signed-in patient, so only a fully
    // resolved `User` may read them. The backend role from `GET /users/me`
    // is the only authority, and a Doctor is NEVER treated as a patient
    // merely because its verification status is not approved.

    // The authentication state is still being restored.
    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    // A completed profile failure. `profileError` is only ever set by a
    // FINISHED request, and it is checked BEFORE the profile wait below, so
    // a failure can never leave a spinner on the screen.
    if (profileError) {
        return (
            <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                <Alert
                    severity="warning"
                    sx={{ borderRadius: 3 }}
                    action={
                        <Button color="inherit" size="small" onClick={retryProfile} disabled={profileLoading}>
                            Retry
                        </Button>
                    }
                >
                    <AlertTitle sx={{ fontWeight: 700 }}>Your account could not be verified</AlertTitle>
                    {profileError}
                </Alert>
            </Box>
        );
    }

    // A profile request is in flight. This covers BOTH the first lookup
    // (`profileLoaded` still false) and a RETRY of a failed lookup
    // (`profileLoaded` already true, so the held role may be stale).
    if (profileLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    // No profile, no error and no request in flight. Fail closed with a
    // finite message instead of spinning for ever.
    if (!profileLoaded) {
        return (
            <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                <Alert
                    severity="warning"
                    sx={{ borderRadius: 3 }}
                    action={
                        <Button color="inherit" size="small" onClick={retryProfile} disabled={profileLoading}>
                            Retry
                        </Button>
                    }
                >
                    <AlertTitle sx={{ fontWeight: 700 }}>Your profile is unavailable</AlertTitle>
                    Your MediMart profile could not be loaded. Please try again.
                </Alert>
            </Box>
        );
    }

    // The Admin flag is handled FIRST. Health records belong to a patient, so
    // an administrator is refused rather than being shown patient content.
    // A `User` keeps the existing records behaviour.
    if (admin || role === 'Admin') {
        return <HealthRecordsAccessDenied onNavigate={navigate} />;
    }

    if (role !== 'User') {
        if (role === 'Doctor') {
            // The verification status is still being fetched for this
            // account. Access is never granted while it is unknown.
            if (doctorVerificationLoading) {
                return (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                        <CircularProgress color="primary" />
                    </Box>
                );
            }

            // The verification request failed. This is NOT a resolved and
            // unapproved application: the lookup is retryable.
            if (doctorVerificationError) {
                return (
                    <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                        <Alert
                            severity="warning"
                            sx={{ borderRadius: 3 }}
                            action={
                                <Button
                                    color="inherit"
                                    size="small"
                                    onClick={refreshDoctorVerification}
                                    disabled={doctorVerificationLoading}
                                >
                                    Retry
                                </Button>
                            }
                        >
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                Your doctor verification could not be confirmed
                            </AlertTitle>
                            {doctorVerificationError}
                        </Alert>
                    </Box>
                );
            }

            // An approved doctor belongs in the Doctor Dashboard, so the
            // records are not shown to it. The redirect replaces the history
            // entry, so the Back button cannot return to the records.
            if (doctorVerificationStatus === 'approved') {
                return <Navigate to="/doctor/dashboard" replace />;
            }

            // A status the backend does not define means the answer could
            // not be interpreted, so the access is denied with a retry.
            if (
                doctorVerificationStatus !== null
                && !KNOWN_DOCTOR_VERIFICATION_STATUSES.includes(doctorVerificationStatus)
            ) {
                return (
                    <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                        <Alert
                            severity="warning"
                            sx={{ borderRadius: 3 }}
                            action={
                                <Button
                                    color="inherit"
                                    size="small"
                                    onClick={refreshDoctorVerification}
                                    disabled={doctorVerificationLoading}
                                >
                                    Retry
                                </Button>
                            }
                        >
                            <AlertTitle sx={{ fontWeight: 700 }}>
                                Your doctor verification status is unavailable
                            </AlertTitle>
                            We could not read the doctor verification status of this account. Please try again.
                        </Alert>
                    </Box>
                );
            }

            // A resolved, but NOT approved, application (or no application at
            // all). The doctor is offered its own application status page,
            // and the patient records are never shown.
            return (
                <HealthRecordsAccessDenied
                    onNavigate={navigate}
                    destination="/doctor/application/status"
                />
            );
        }

        // A role the backend does not define. Fail closed: the patient
        // records are NEVER shown as a fallback for an unknown role.
        return <HealthRecordsAccessDenied onNavigate={navigate} />;
    }

    const activePath = location.pathname.replace(/^\/dashboard\/records\/?/, '');

    const menuItems = [
        { text: 'Overview', path: '', icon: <DashboardIcon /> },
        { text: 'Health Profile', path: 'profile', icon: <PersonIcon /> },
        { text: 'Medical History', path: 'history', icon: <HistoryIcon /> },
        { text: 'Allergies', path: 'allergies', icon: <ReportIcon /> },
        { text: 'Medical Documents', path: 'documents', icon: <DescriptionIcon /> },
        { text: 'Prescriptions', path: 'prescriptions', icon: <ReceiptLongIcon /> },
        { text: 'Consultations', path: 'consultations', icon: <EventNoteIcon /> },
        { text: 'Access & Consent', path: 'access', icon: <LockPersonIcon /> },
        {
            text: 'Back to Dashboard',
            path: null,
            icon: <ArrowBackIcon />,
            action: () => navigate('/dashboard', { replace: true }),
        },
    ].map((item) => ({
        ...item,
        active: item.path !== null && item.path === activePath,
    }));

    const handleNavigate = (item) => {
        if (item.action) {
            item.action();
            return;
        }
        navigate(`${BASE_PATH}${item.path ? `/${item.path}` : ''}`);
    };

    return (
        <DashboardLayout
            menuItems={menuItems}
            onNavigate={handleNavigate}
            title="My Health Records"
        >
            <Routes>
                <Route index element={<HealthRecordsOverview />} />
                <Route path="profile" element={<PatientHealthProfile />} />
                <Route path="history" element={<MedicalHistory />} />
                <Route path="allergies" element={<AllergyManagement />} />
                <Route path="documents" element={<MedicalDocumentManagement />} />
                <Route path="prescriptions" element={<PrescriptionHistory />} />
                <Route path="consultations" element={<ConsultationHistory />} />
                <Route path="access" element={<AccessConsentManagement />} />
            </Routes>
            <MarketplaceFooter />
        </DashboardLayout>
    );
};

export default HealthRecords;
