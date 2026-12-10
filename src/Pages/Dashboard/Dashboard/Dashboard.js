import React from 'react';
import { Box, CircularProgress } from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import BorderColorIcon from '@mui/icons-material/BorderColor';
import PaymentIcon from '@mui/icons-material/Payment';
import RateReviewIcon from '@mui/icons-material/RateReview';
import LogoutIcon from '@mui/icons-material/Logout';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import EventNoteIcon from '@mui/icons-material/EventNote';
import InventoryIcon from '@mui/icons-material/Inventory2';
import CategoryIcon from '@mui/icons-material/Category';
import GroupIcon from '@mui/icons-material/Group';
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import LocalHospitalIcon from '@mui/icons-material/LocalHospital';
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
    const { logout, admin, isLoading } = useAuth();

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

    const menuItems = [
        { text: 'Dashboard', path: '', icon: <DashboardIcon />, adminOnly: false },
        { text: admin ? 'Manage All Orders' : 'My Orders', path: admin ? 'manageorders' : 'myorders', icon: <BorderColorIcon />, adminOnly: false },
        { text: admin ? 'Make Admin' : 'Make Payment', path: admin ? 'makeadmin' : 'makepayment', icon: admin ? <GroupIcon /> : <PaymentIcon />, adminOnly: false },
        { text: admin ? 'Add Product' : 'Review', path: admin ? 'addproducts' : 'review', icon: <RateReviewIcon />, adminOnly: false },
        { text: admin ? 'Manage Appointments' : 'My Appointments', path: admin ? 'manageappointments' : 'myappointments', icon: <EventNoteIcon />, adminOnly: false },
        { text: 'My Health Records', path: 'records', icon: <MedicalInformationIcon />, adminOnly: false },
        { text: 'Manage Products', path: 'manageproducts', icon: <InventoryIcon />, adminOnly: true },
        { text: 'Medicine Inventory', path: 'manageinventory', icon: <CategoryIcon />, adminOnly: true },
        { text: 'Manage Doctors', path: 'managedoctors', icon: <LocalHospitalIcon />, adminOnly: true },
        { text: 'Go Back', path: null, icon: <ArrowBackIcon />, adminOnly: false, action: () => navigate('/', { replace: true }) },
        { text: 'Log Out', path: null, icon: <LogoutIcon />, adminOnly: false, action: handleLogout },
    ];

    const visibleItems = menuItems.filter((item) => !item.adminOnly || admin);

    const handleNavigate = (item) => {
        if (item.action) {
            item.action();
            return;
        }
        if (item.path !== null) {
            navigate(`/dashboard${item.path === '' ? '' : '/' + item.path}`);
        }
    };

    const activePath = location.pathname.replace(/^\/dashboard\/?/, '');

    if (isLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" />
            </Box>
        );
    }

    return (
        <DashboardLayout
            menuItems={visibleItems}
            activePath={activePath}
            onNavigate={handleNavigate}
            title="Dashboard"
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
