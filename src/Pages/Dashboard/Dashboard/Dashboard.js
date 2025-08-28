import React, { useState } from 'react';
import { styled, useTheme } from '@mui/material/styles';
import { Box, CssBaseline, AppBar as MuiAppBar, Toolbar, Drawer as MuiDrawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, IconButton, Divider, Typography } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DashboardIcon from '@mui/icons-material/Dashboard';
import BorderColorIcon from '@mui/icons-material/BorderColor';
import PaymentIcon from '@mui/icons-material/Payment';
import RateReviewIcon from '@mui/icons-material/RateReview';
import LogoutIcon from '@mui/icons-material/Logout';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import { NavLink, useNavigate, Routes, Route } from 'react-router-dom';
import DashboardHome from '../DashboardHome/DashboardHome';
import MyOrders from '../MyOrders/MyOrders';
import MakePayment from '../MakePayment/MakePayment';
import Review from '../Review/Review';
import ManageOrders from '../AdminPanel/ManageOrders/ManageOrders';
import MakeAdmin from '../AdminPanel/MakeAdmin/MakeAdmin';
import AddProducts from '../AdminPanel/AddProducts/AddProducts';
import ManageProducts from '../AdminPanel/ManageProducts/ManageProducts';
import AdminRoute from '../../Shared/AdminRoute/AdminRoute';
import useAuth from '../../../Hooks/useAuth';
import Footer from '../../Shared/Footer/Footer';
import MyAppointment from '../MyAppointment/MyAppointment';
import EventNoteIcon from '@mui/icons-material/EventNote';
import ManageAppointments from '../AdminPanel/ManageAppointments/ManageAppointments';


const drawerWidth = 260;

const openedMixin = (theme) => ({
    width: drawerWidth,
    transition: theme.transitions.create('width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.enteringScreen,
    }),
    overflowX: 'hidden',
    background: '#ffffff',
    borderRight: '1px solid #e0e0e0',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
});

const closedMixin = (theme) => ({
    transition: theme.transitions.create('width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),
    overflowX: 'hidden',
    width: `calc(${theme.spacing(7)} + 1px)`,
    [theme.breakpoints.up('sm')]: {
        width: `calc(${theme.spacing(8)} + 1px)`,
    },
    background: '#ffffff',
    borderRight: '1px solid #e0e0e0',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
});

const DrawerHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
    padding: theme.spacing(0, 1),
    ...theme.mixins.toolbar,
    background: '#ffffff',
    borderBottom: '1px solid #e0e0e0',
}));

const AppBar = styled(MuiAppBar, {
    shouldForwardProp: (prop) => prop !== 'open',
})(({ theme, open }) => ({
    zIndex: theme.zIndex.drawer + 1,
    transition: theme.transitions.create(['width', 'margin'], {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),
    background: '#ffffff',
    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
    ...(open && {
        marginLeft: drawerWidth,
        width: `calc(100% - ${drawerWidth}px)`,
        transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.enteringScreen,
        }),
    }),
}));

const Drawer = styled(MuiDrawer, { shouldForwardProp: (prop) => prop !== 'open' })(
    ({ theme, open }) => ({
        width: drawerWidth,
        flexShrink: 0,
        whiteSpace: 'nowrap',
        boxSizing: 'border-box',
        ...(open && {
            ...openedMixin(theme),
            '& .MuiDrawer-paper': openedMixin(theme),
        }),
        ...(!open && {
            ...closedMixin(theme),
            '& .MuiDrawer-paper': closedMixin(theme),
        }),
    }),
);

const Dashboard = () => {
    const theme = useTheme();
    const [open, setOpen] = useState(false);
    const navigate = useNavigate();
    const { logout, admin, isLoading } = useAuth();

    const handleDrawerOpen = () => setOpen(true);
    const handleDrawerClose = () => setOpen(false);

    const menuItems = [
        { text: 'Dashboard', path: '', icon: <DashboardIcon />, adminOnly: false },
        { text: admin ? 'Manage All Orders' : 'My Orders', path: admin ? 'manageorders' : 'myorders', icon: <BorderColorIcon />, adminOnly: false },
        { text: admin ? 'Make Admin' : 'Make Payment', path: admin ? 'makeadmin' : 'makepayment', icon: <PaymentIcon />, adminOnly: false },
        { text: admin ? 'Add Product' : 'Review', path: admin ? 'addproducts' : 'review', icon: <RateReviewIcon />, adminOnly: false },
        { text: admin ? 'Manage Appointments' : 'My Appointments', path: admin ? 'manageappointments' : 'myappointments', icon: <EventNoteIcon />, adminOnly: false },
        { text: 'Manage Products', path: 'manageproducts', icon: <RateReviewIcon />, adminOnly: true },
        { text: 'Go Back', path: null, icon: <ArrowBackIcon />, adminOnly: false, action: () => navigate('/', { replace: true }) },
        { text: 'Log Out', path: null, icon: <LogoutIcon />, adminOnly: false, action: logout },
    ];

    if (isLoading) {
        return (
            <Box sx={{ 
                display: 'flex', 
                justifyContent: 'center', 
                alignItems: 'center', 
                minHeight: '100vh', 
                bgcolor: '#f5f5f5',
                color: '#333333'
            }}>
                <Typography sx={{ fontSize: '1.2rem' }}>
                    Loading...
                </Typography>
            </Box>
        );
    }

    return (
        <Box sx={{ display: 'flex', bgcolor: '#f5f5f5', minHeight: '100vh' }}>
            <CssBaseline />
            <AppBar position="fixed" open={open}>
                <Toolbar sx={{ bgcolor: '#ffffff', color: '#333333' }}>
                    <IconButton
                        color="inherit"
                        aria-label="open drawer"
                        onClick={handleDrawerOpen}
                        edge="start"
                        sx={{ 
                            mr: 2, 
                            ...(open && { display: 'none' }), 
                            color: '#333333',
                            '&:hover': { color: '#1976d2' }
                        }}
                    >
                        <MenuIcon />
                    </IconButton>
                    <Typography 
                        variant="h6" 
                        noWrap 
                        component="div" 
                        sx={{ color: '#333333', fontWeight: 500 }}
                    >
                        Dashboard
                    </Typography>
                </Toolbar>
            </AppBar>
            <Drawer variant="permanent" open={open}>
                <DrawerHeader>
                    <IconButton 
                        onClick={handleDrawerClose}
                        sx={{ color: '#333333', '&:hover': { color: '#1976d2' } }}
                    >
                        {theme.direction === 'rtl' ? <ChevronRightIcon /> : <ChevronLeftIcon />}
                    </IconButton>
                </DrawerHeader>
                <Divider sx={{ borderColor: '#e0e0e0' }} />
                <List>
                    {menuItems.map((item, index) => (
                        (!item.adminOnly || admin) && (
                            <ListItem key={item.text} disablePadding sx={{ display: 'block' }}>
                                {item.action ? (
                                    <ListItemButton
                                        onClick={item.action}
                                        sx={{
                                            minHeight: 48,
                                            justifyContent: open ? 'initial' : 'center',
                                            px: 2.5,
                                            color: '#333333',
                                            '&:hover': { bgcolor: '#e0e0e0' },
                                            '&.Mui-selected': { bgcolor: '#e3f2fd', color: '#1976d2' },
                                        }}
                                    >
                                        <ListItemIcon
                                            sx={{
                                                minWidth: 0,
                                                mr: open ? 3 : 'auto',
                                                justifyContent: 'center',
                                                color: '#333333',
                                                '&:hover': { color: '#1976d2' },
                                            }}
                                        >
                                            {item.icon}
                                        </ListItemIcon>
                                        {open && <ListItemText primary={item.text} />}
                                    </ListItemButton>
                                ) : (
                                    <NavLink
                                        to={`/dashboard${item.path === '' ? '' : '/' + item.path}`}
                                        style={{ textDecoration: 'none', color: 'inherit' }}
                                        className={({ isActive }) => (isActive ? 'active' : '')}
                                        end={item.path === ''}
                                    >
                                        <ListItemButton
                                            sx={{
                                                minHeight: 48,
                                                justifyContent: open ? 'initial' : 'center',
                                                px: 2.5,
                                                color: '#333333',
                                                '&:hover': { bgcolor: '#e0e0e0' },
                                                '&.Mui-selected': { bgcolor: '#e3f2fd', color: '#1976d2' },
                                            }}
                                            selected={item.path && window.location.pathname === `/dashboard${item.path === '' ? '' : '/' + item.path}`}
                                        >
                                            <ListItemIcon
                                                sx={{
                                                    minWidth: 0,
                                                    mr: open ? 3 : 'auto',
                                                    justifyContent: 'center',
                                                    color: '#333333',
                                                    '&:hover': { color: '#1976d2' },
                                                }}
                                            >
                                                {item.icon}
                                            </ListItemIcon>
                                            {open && <ListItemText primary={item.text} />}
                                        </ListItemButton>
                                    </NavLink>
                                )}
                            </ListItem>
                        )
                    ))}
                </List>
            </Drawer>
            <Box 
                component="main" 
                sx={{ 
                    flexGrow: 1, 
                    p: 3, 
                    width: { sm: `calc(100% - ${drawerWidth}px)` }, 
                    bgcolor: '#ffffff',
                    border: '1px solid #e0e0e0',
                    borderRadius: 1,
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                }}
            >
                <DrawerHeader />
                <Routes>
                    <Route path="/" element={<DashboardHome />} />
                    <Route path="myorders" element={<MyOrders />} />
                    <Route path="makepayment" element={<MakePayment />} />
                    <Route path="review" element={<Review />} />
                    <Route path="myappointments" element={<MyAppointment />} />
                    <Route path="makeadmin" element={<AdminRoute><MakeAdmin /></AdminRoute>} />
                    <Route path="manageorders" element={<AdminRoute><ManageOrders /></AdminRoute>} />
                    <Route path="addproducts" element={<AdminRoute><AddProducts /></AdminRoute>} />
                    <Route path="manageproducts" element={<AdminRoute><ManageProducts /></AdminRoute>} />
                    <Route path="manageappointments" element={<AdminRoute><ManageAppointments /></AdminRoute>} />
                </Routes>
                <Divider sx={{ my: 2, borderColor: '#e0e0e0' }} />
                <Footer />
            </Box>
        </Box>
    );
};

export default Dashboard;