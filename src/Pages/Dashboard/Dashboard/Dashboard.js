import React from 'react';
import { Box, CircularProgress } from '@mui/material';
import LogoutIcon from '@mui/icons-material/Logout';
import {
    patientNavigationItems,
    adminNavigationItems,
    doctorNavigationItems,
    isNavigationItemActive,
} from '../../../components/layout/dashboardNavigation';
import { useNavigate, Routes, Route, useLocation } from 'react-router-dom';
import DashboardHome from '../DashboardHome/DashboardHome';
import MyOrders from '../MyOrders/MyOrders';
import MakePayment from '../MakePayment/MakePayment';
import Review from '../Review/Review';
import ManageOrders from '../AdminPanel/ManageOrders/ManageOrders';
import MakeAdmin from '../AdminPanel/MakeAdmin/MakeAdmin';
import AddProducts from '../AdminPanel/AddProducts/AddProducts';
import ManageProducts from '../AdminPanel/ManageProducts/ManageProducts';
import ManageInventory from '../AdminPanel/ManageInventory/ManageInventory';
import AdminRoute from '../../Shared/AdminRoute/AdminRoute';
import useAuth from '../../../Hooks/useAuth';
import swal from '../../../services/notification';
import Footer from '../../Shared/Footer/Footer';
import MyAppointment from '../MyAppointment/MyAppointment';
import ManageAppointments from '../AdminPanel/ManageAppointments/ManageAppointments';
import ManageDoctors from '../AdminPanel/ManageDoctors/ManageDoctors';
import ManageDoctorDetails from '../AdminPanel/ManageDoctors/ManageDoctorDetails';
import DashboardLayout from '../../../components/layout/DashboardLayout';

const Dashboard = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { logout, admin, role, isLoading } = useAuth();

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
    } else if (role === 'Doctor') {
        roleItems = doctorNavigationItems;
    }

    let dashboardTitle = 'Patient Dashboard';
    if (admin) {
        dashboardTitle = 'Admin Dashboard';
    } else if (role === 'Doctor') {
        dashboardTitle = 'Doctor Dashboard';
    }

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

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" />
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
                <Route index element={<DashboardHome />} />
                <Route path="myorders" element={<MyOrders />} />
                <Route path="makepayment" element={<MakePayment />} />
                <Route path="review" element={<Review />} />
                <Route path="myappointments" element={<MyAppointment />} />
                <Route path="makeadmin" element={<AdminRoute><MakeAdmin /></AdminRoute>} />
                <Route path="manageorders" element={<AdminRoute><ManageOrders /></AdminRoute>} />
                <Route path="addproducts" element={<AdminRoute><AddProducts /></AdminRoute>} />
                <Route path="manageproducts" element={<AdminRoute><ManageProducts /></AdminRoute>} />
                <Route path="manageinventory" element={<AdminRoute><ManageInventory /></AdminRoute>} />
                <Route path="manageappointments" element={<AdminRoute><ManageAppointments /></AdminRoute>} />
                <Route path="managedoctors" element={<AdminRoute><ManageDoctors /></AdminRoute>} />
                <Route path="managedoctors/:id" element={<AdminRoute><ManageDoctorDetails /></AdminRoute>} />
            </Routes>
            <Footer />
        </DashboardLayout>
    );
};

export default Dashboard;
