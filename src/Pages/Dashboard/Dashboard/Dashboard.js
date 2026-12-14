import React from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    CircularProgress,
    GridLegacy as Grid,
    Typography,
} from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import {
    patientNavigationItems,
    adminNavigationItems,
    doctorNavigationItems,
    isNavigationItemActive,
} from '../../../components/layout/dashboardNavigation';
import { Navigate, useNavigate, Routes, Route, useLocation } from 'react-router-dom';
import DashboardHome from '../DashboardHome/DashboardHome';
import MyOrders from '../MyOrders/MyOrders';
import MakePayment from '../MakePayment/MakePayment';
import Review from '../Review/Review';
import { adminRouteConfigs } from '../adminRouteConfigs';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import MarketplaceFooter from '../../Shared/Footer/MarketplaceFooter';
import MyAppointment from '../MyAppointment/MyAppointment';
import DashboardLayout from '../../../components/layout/DashboardLayout';
import OrderSummary from '../../../components/dashboard/OrderSummary';
import AppointmentSummary from '../../../components/dashboard/AppointmentSummary';
import HealthRecordsSummary from '../../../components/dashboard/HealthRecordsSummary';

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
 * The page shown when a doctor account may not use the patient dashboard.
 *
 * It never offers the doctor dashboard to an account that is not approved,
 * and it links to the existing applicant status route so the account can
 * follow its own application.
 */
const DoctorApplicationDenied = ({ reason, status, onNavigate }) => {
    const noApplication = reason === 'noApplication';

    return (
        <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
            <Alert severity="warning" sx={{ borderRadius: 3 }}>
                <AlertTitle sx={{ fontWeight: 700 }}>
                    {noApplication
                        ? 'No doctor application was found'
                        : 'Your doctor application is not approved yet'}
                </AlertTitle>

                <Typography variant="body2" sx={{ mb: 2 }}>
                    {noApplication
                        ? 'This account has no doctor application. The patient dashboard is only '
                            + 'available to patient accounts, and the doctor dashboard opens once an '
                            + 'administrator approves a doctor application.'
                        : 'Your doctor access needs an approved application. Current status: '
                            + status + '.'}
                </Typography>

                <Button
                    variant="contained"
                    onClick={() => onNavigate('/doctor/application/status', { replace: true })}
                >
                    View my application
                </Button>
            </Alert>
        </Box>
    );
};

/**
 * The patient overview of the dashboard.
 *
 * It is a READ ONLY summary of the information the backend already exposes
 * for the signed-in patient: the medicine orders, the doctor appointments
 * and the health records. Every section owns its own loading, error and
 * retry state, so a failing request in one section never hides the others.
 *
 * The existing `DashboardHome` page is kept for the ADMIN dashboard, so the
 * admin overview, its statistics and its actions are untouched.
 */
const PatientOverview = ({ profile, user }) => {
    const displayName = profile?.name || user?.displayName || 'there';

    return (
        <Box>
            <Box sx={{ mb: 3 }}>
                <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary' }}>
                    Welcome, {displayName}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                    Your medicines, appointments and health records in one place.
                </Typography>
            </Box>

            <Grid container spacing={2.5}>
                <Grid item xs={12} md={6}>
                    <OrderSummary />
                </Grid>
                <Grid item xs={12} md={6}>
                    <AppointmentSummary />
                </Grid>
                <Grid item xs={12}>
                    <HealthRecordsSummary />
                </Grid>
            </Grid>
        </Box>
    );
};

const Dashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const {
        logout,
        admin,
        role,
        isLoading,
        profile,
        user,
        profileLoaded,
        profileError,
        profileLoading,
        retryProfile,
        doctorVerificationStatus,
        doctorVerificationLoading,
        doctorVerificationError,
        refreshDoctorVerification,
    } = useAuth();

    /**
     * Signs the user out and returns to the login page.
     *
     * The redirect happens ONLY when Firebase really signed the account out.
     * A failed sign-out leaves the account signed in, so the visitor stays in
     * the authenticated experience and the failure is shown instead of a
     * successful sign-out.
     */
    const handleLogout = async () => {
        const result = await logout().catch((error) => {
            // The hook reports its own failures; this is only a safety net so
            // a rejected sign-out never navigates as though it had worked.
            console.error('Logout error:', error);
            return { success: false, error: 'Logout failed. Please try again.' };
        });

        if (!result?.success) {
            swal.fire({
                icon: 'error',
                title: 'Logout failed',
                text: result?.error || 'Logout failed. Please try again.',
                toast: true,
            });
            return;
        }

        navigate('/login', { replace: true });
    };

    let roleItems = patientNavigationItems;
    if (admin) {
        roleItems = adminNavigationItems;
    } else if (role === 'Doctor' && doctorVerificationStatus === 'approved') {
        roleItems = doctorNavigationItems;
    }

    let dashboardTitle = 'Patient Dashboard';
    if (admin) {
        dashboardTitle = 'Admin Dashboard';
    } else if (role === 'Doctor' && doctorVerificationStatus === 'approved') {
        dashboardTitle = 'Doctor Dashboard';
    }

    /**
     * The landing page of the dashboard.
     *
     * The ADMIN keeps the existing `DashboardHome` page with its statistics
     * and its actions, so the admin overview is unchanged. The PATIENT gets
     * the new summary of the orders, the appointments and the health records.
     */
    const dashboardHome = admin ? (
        <DashboardHome />
    ) : (
        <PatientOverview profile={profile} user={user} />
    );

    const menuItems = [
        ...roleItems.map((item) => ({
            ...item,
            icon: React.createElement(item.icon),
            active: isNavigationItemActive(location.pathname, item),
        })),
        {
            text: 'Logout',
            path: null,
            icon: <LogoutIcon />,
            action: handleLogout,
        },
    ];

    const handleNavigate = (item) => {
        if (item.action) {
            item.action();
            return;
        }
        if (item.path !== null) {
            navigate(item.path);
        }
    };

    // ------------------------------------------------------------------
    // Authentication and authorization gate
    // ------------------------------------------------------------------
    // The dashboard is reachable by EVERY authenticated account, so the role
    // is decided here, BEFORE any dashboard content is rendered. The backend
    // role from `GET /users/me` is the only authority.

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
    // Nothing role protected is decided until the request has answered.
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

    // The Admin flag is handled FIRST, so an administrator can never fall
    // through to the patient dashboard. A `User` keeps the existing patient
    // behaviour; every other role is refused here.
    if (admin || role === 'Admin') {
        // The existing Admin dashboard is rendered below.
    } else if (role === 'User') {
        // The existing patient dashboard is rendered below.
    } else if (role === 'Doctor') {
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

        // An approved doctor belongs in the Doctor Dashboard. The
        // redirect replaces the history entry, so the Back button can
        // never return to the patient dashboard.
        if (doctorVerificationStatus === 'approved') {
            return <Navigate to="/doctor/dashboard" replace />;
        }

        // No application at all. The account is a doctor, but there is
        // nothing approved to unlock, so the patient dashboard is not
        // shown.
        if (doctorVerificationStatus === null) {
            return <DoctorApplicationDenied reason="noApplication" onNavigate={navigate} />;
        }

        // A status the backend does not define means the answer could
        // not be interpreted, so the access is denied with a retry.
        if (!KNOWN_DOCTOR_VERIFICATION_STATUSES.includes(doctorVerificationStatus)) {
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

        // A resolved, but NOT approved, application. A doctor account is
        // never treated as a patient, so the patient dashboard is
        // refused and the application status is offered instead.
        return (
            <DoctorApplicationDenied
                reason="notApproved"
                status={doctorVerificationStatus}
                onNavigate={navigate}
            />
        );
    } else {
        // A role the backend does not define. Fail closed: the patient
        // navigation is NEVER used as a fallback for an unknown role.
        return (
            <Box sx={{ maxWidth: 560, mx: 'auto', mt: { xs: 4, md: 8 }, px: 2 }}>
                <Alert severity="warning" sx={{ borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>This dashboard is not available for your account</AlertTitle>
                    Your MediMart account role is not recognised. Please sign in again or contact support.
                </Alert>
            </Box>
        );
    }

    return (
        <DashboardLayout
            menuItems={menuItems}
            onNavigate={handleNavigate}
            title={dashboardTitle}
        >
            <Routes>
                <Route index element={dashboardHome} />
                <Route path="myorders" element={<MyOrders />} />
                <Route path="makepayment" element={<MakePayment />} />
                <Route path="review" element={<Review />} />
                <Route path="myappointments" element={<MyAppointment />} />
                {/* The Admin feature routes live in their own configuration so
                    the dashboard route tree stays readable. Every entry keeps
                    the EXACT `AdminRoute` guard it had here. */}
                {adminRouteConfigs.map((config) => (
                    <Route key={config.path} path={config.path} element={config.element} />
                ))}
            </Routes>
            <MarketplaceFooter />
        </DashboardLayout>
    );
};

export default Dashboard;
