import React, { useEffect, useState } from 'react';
import { Alert, AlertTitle, Box, Button, CircularProgress, Typography } from '@mui/material';
import { Navigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';
import { getDoctorApplicationStatus } from '../../../services/doctorApplicationsService';

/**
 * The role the backend assigns to an approved doctor account.
 */
const DOCTOR_ROLE = 'Doctor';

/**
 * DoctorRoute — guards the pages that need an APPROVED doctor account.
 *
 * It follows the same pattern as the shared `PrivateRoute` and `AdminRoute`:
 *
 *  - an unauthenticated visitor is sent to the login page and the requested
 *    location is preserved, exactly like `PrivateRoute` does;
 *  - an authenticated account that is not a doctor is refused;
 *  - a doctor account whose application is NOT approved is refused as well.
 *
 * The role alone is NOT enough. The backend's `requireDoctor` middleware only
 * grants access when the linked doctor profile has the `approved` verification
 * status, and a suspended doctor keeps the `Doctor` role in the database. The
 * frontend therefore reads the applicant's OWN status from
 * `GET /doctor/application/status` and applies the same rule.
 *
 * The backend `requireDoctor` middleware remains the final authorization
 * boundary for every protected API request. This guard only avoids showing a
 * page the account cannot use.
 */
const DoctorRoute = ({ children }) => {
    const {
        user,
        role,
        profileLoaded,
        profileError,
        profileLoading,
        retryProfile,
        isLoading,
    } = useAuth();
    const location = useLocation();

    const [checking, setChecking] = useState(true);
    const [verificationStatus, setVerificationStatus] = useState(null);
    const [verificationError, setVerificationError] = useState('');

    useEffect(() => {
        // The role is unknown until the database-backed profile is loaded.
        if (!user?.email || !profileLoaded) return undefined;
        if (role !== DOCTOR_ROLE) {
            setChecking(false);
            return undefined;
        }

        let isActive = true;
        setChecking(true);

        // The applicant's own status endpoint. It is the same endpoint the
        // applicant uses, so no Admin-only information is involved.
        getDoctorApplicationStatus()
            .then((status) => {
                if (!isActive) return;
                setVerificationStatus(status?.verificationStatus || null);
                setVerificationError('');
            })
            .catch((error) => {
                if (!isActive) return;
                // A doctor without an application cannot be approved either.
                setVerificationStatus(null);
                setVerificationError(
                    error?.response?.data?.error ||
                        'We could not confirm your doctor verification status.'
                );
            })
            .finally(() => {
                if (!isActive) return;
                setChecking(false);
            });

        return () => {
            isActive = false;
        };
    }, [user, role, profileLoaded]);

    // The authentication state is still being restored, so nothing is decided
    // yet.
    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    // An unauthenticated visitor is sent to the login page BEFORE any profile
    // wait, so a finished sign-out never leaves the spinner on the screen.
    if (!user?.email) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // The account is authenticated, but its role is unknown until the
    // database-backed profile has been loaded.
    if (!profileLoaded) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    /**
     * The account is authenticated, but its profile could not be loaded, so
     * the role is unknown. The area is refused (an unknown role must never
     * grant access) and the lookup can be retried.
     */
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

    if (role !== DOCTOR_ROLE) {
        return <DoctorAccessDenied reason="onlyDoctor" />;
    }

    if (checking) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    if (verificationStatus !== 'approved') {
        return (
            <DoctorAccessDenied
                reason="notApproved"
                verificationStatus={verificationStatus}
                errorMessage={verificationError}
            />
        );
    }

    return children;
};

/**
 * The page shown when an account may not use the doctor area.
 *
 * It explains the situation instead of showing a blank screen, and it never
 * claims that the account is a doctor.
 */
const DoctorAccessDenied = ({ reason, verificationStatus, errorMessage }) => {
    const notApproved = reason === 'notApproved';

    return (
        <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
            <Alert severity="warning" sx={{ borderRadius: 3 }}>
                <AlertTitle sx={{ fontWeight: 700 }}>
                    {notApproved
                        ? 'Your doctor application is not approved yet'
                        : 'This area is for approved doctors'}
                </AlertTitle>

                {notApproved ? (
                    <>
                        <Typography variant="body2" sx={{ mb: 2 }}>
                            {errorMessage ||
                                'Your doctor access needs an approved application. An administrator '
                                    + 'reviews every application before the doctor features are unlocked.'}
                        </Typography>
                        {verificationStatus && (
                            <Typography variant="body2" sx={{ mb: 2 }}>
                                Current status: <strong>{verificationStatus}</strong>
                            </Typography>
                        )}
                        <Button variant="contained" href="/doctor/application/status">
                            View my application
                        </Button>
                    </>
                ) : (
                    <>
                        <Typography variant="body2" sx={{ mb: 2 }}>
                            This account is not an approved doctor. Apply for a doctor account or
                            sign in with the account that is.
                        </Typography>
                        <Button variant="contained" href="/doctor/apply">
                            Apply as a doctor
                        </Button>
                    </>
                )}
            </Alert>
        </Box>
    );
};

export default DoctorRoute;
