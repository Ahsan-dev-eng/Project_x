import React from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import LogoutIcon from '@mui/icons-material/Logout';
import DashboardLayout from '../../../components/layout/DashboardLayout';
import {
    doctorNavigationItems,
    isNavigationItemActive,
} from '../../../components/layout/dashboardNavigation';
import MarketplaceFooter from '../../Shared/Footer/MarketplaceFooter';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import DoctorDashboardHome from './DoctorDashboardHome';
import DoctorProfile from './DoctorProfile';
import DoctorAvailability from './DoctorAvailability';
import DoctorAppointments from './DoctorAppointments';
import DoctorAppointmentDetails from './DoctorAppointmentDetails';
import DoctorPatients from './DoctorPatients';
import DoctorPatientRecords from './DoctorPatientRecords';

/**
 * The URL prefix of the Doctor Dashboard.
 *
 * The route is guarded by the shared `DoctorRoute` in `src/App.js`, so only an
 * APPROVED doctor ever reaches this shell.
 */
export const DOCTOR_DASHBOARD_PATH = '/doctor/dashboard';

/**
 * Doctor Dashboard — the shell of the doctor area.
 *
 * It reuses the shared `DashboardLayout`, so the doctor area looks exactly
 * like the User and Admin dashboards: a permanent collapsible sidebar on large
 * screens and a temporary drawer on small ones.
 *
 * The sidebar carries ONLY doctor destinations. The Admin-only entries
 * (Manage Orders, Manage Products, Make Admin, Manage Doctors) and the
 * User-only entries (My Orders, Make Payment, Review, My Health Records) are
 * deliberately absent, so a doctor never sees a destination they cannot use.
 */
const DoctorDashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logout } = useAuth();

    /**
     * Signs the doctor out and returns to the login page.
     *
     * The redirect happens ONLY when Firebase really signed the account out.
     * A failed sign-out leaves the account signed in, so the doctor stays in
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

    const menuItems = [
        ...doctorNavigationItems.map((item) => ({
            ...item,
            icon: React.createElement(item.icon),
            active: isNavigationItemActive(location.pathname, item),
        })),
        { text: 'Logout', path: null, icon: <LogoutIcon />, action: handleLogout },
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

    return (
        <DashboardLayout
            menuItems={menuItems}
            onNavigate={handleNavigate}
            title="Doctor Dashboard"
        >
            <Routes>
                <Route index element={<DoctorDashboardHome />} />
                <Route path="profile" element={<DoctorProfile />} />
                {/* The doctor's own weekly availability schedule. */}
                <Route path="availability" element={<DoctorAvailability />} />
                <Route path="appointments" element={<DoctorAppointments />} />
                <Route path="appointments/:id" element={<DoctorAppointmentDetails />} />
                <Route path="patients" element={<DoctorPatients />} />
                {/* The consent aware patient records of one patient. */}
                <Route path="patients/:patientId/records" element={<DoctorPatientRecords />} />
            </Routes>
            <MarketplaceFooter />
        </DashboardLayout>
    );
};

export default DoctorDashboard;
