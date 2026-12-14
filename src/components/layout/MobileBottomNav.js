import React from 'react';
import { Box, Paper, Typography, Badge } from '@mui/material';
import { NavLink, useLocation } from 'react-router-dom';
import Home from '@mui/icons-material/Home';
import Search from '@mui/icons-material/Search';
import ShoppingCart from '@mui/icons-material/ShoppingCart';
import MedicalServices from '@mui/icons-material/MedicalServices';
import Dashboard from '@mui/icons-material/Dashboard';
import Description from '@mui/icons-material/Description';
import LocalHospital from '@mui/icons-material/LocalHospital';
import PersonOutline from '@mui/icons-material/PersonOutline';
import useAuth from '../../Hooks/useAuth';
import { useCart } from '../../Context/CartProvider';

/**
 * Fixed bottom navigation for mobile (`xs`/`sm`).
 * Touch targets are 44px+ and the bar respects safe-area insets on iOS.
 */
const MobileBottomNav = () => {
    const { user, role, doctorVerificationStatus } = useAuth();
    const { count } = useCart();
    const location = useLocation();

    /**
     * The bar keeps a fixed, compact number of entries for every signed-in
     * account so it never overflows a narrow phone screen.
     *
     * For a doctor the User-only "Records" tab is replaced by the Doctor
     * Dashboard tab. The patient's own health records stay reachable through
     * the "Dashboard" tab, which opens the ordinary User dashboard.
     *
     * An APPROVED doctor already has the Doctor Dashboard tab, so the generic
     * "Dashboard" tab is omitted for that account: it would only lead back to
     * the Doctor Dashboard. A doctor whose application is not approved keeps
     * the generic tab, because that dashboard still shows the application
     * status.
     */
    const isApprovedDoctor = role === 'Doctor' && doctorVerificationStatus === 'approved';

    const items = [
        { label: 'Home', path: '/home', icon: Home },
        { label: 'Explore', path: '/explore', icon: Search },
        { label: 'Cart', path: '/purchase', icon: ShoppingCart, badge: count },
        { label: 'Doctors', path: '/doctors', icon: MedicalServices },
        ...(user?.email
            ? [
                ...(isApprovedDoctor
                    ? [{ label: 'Doctor', path: '/doctor/dashboard', icon: LocalHospital }]
                    : [{ label: 'Records', path: '/dashboard/records', icon: Description }]),
                ...(!isApprovedDoctor ? [{ label: 'Dashboard', path: '/dashboard', icon: Dashboard }] : []),
            ]
            : [{ label: 'Login', path: '/login', icon: PersonOutline }]),
    ];

    /**
     * The most specific matching path wins, so the `/dashboard/records` tab is
     * highlighted on its own instead of lighting up `/dashboard` as well.
     */
    const activePath = items
        .map((item) => item.path)
        .filter((path) => location.pathname === path || location.pathname.startsWith(`${path}/`))
        .sort((a, b) => b.length - a.length)[0];

    // Authenticated dashboard areas provide their own role-specific drawer.
    // Keeping this public bottom bar out of those areas prevents a doctor or
    // administrator from seeing unrelated patient shopping shortcuts.
    const isDashboardArea = location.pathname === '/dashboard'
        || location.pathname.startsWith('/dashboard/')
        || location.pathname === '/doctor/dashboard'
        || location.pathname.startsWith('/doctor/dashboard/');

    if (isDashboardArea) return null;

    return (
        <Paper
            component="nav"
            aria-label="Primary"
            elevation={0}
            sx={{
                display: { xs: 'flex', md: 'none' },
                position: 'fixed',
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: (theme) => theme.zIndex.appBar,
                borderTop: '1px solid',
                borderColor: 'divider',
                borderRadius: 0,
                px: { xs: 0.5, sm: 2 },
                pt: 0.75,
                pb: 'calc(0.5rem + env(safe-area-inset-bottom))',
                justifyContent: 'space-around',
                backgroundColor: 'background.paper',
            }}
        >
            {items.map((item) => {
                const active = item.path === activePath;
                const Icon = item.icon;
                return (
                    <Box
                        key={item.path}
                        component={NavLink}
                        to={item.path}
                        aria-current={active ? 'page' : undefined}
                        sx={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            minWidth: { xs: 52, sm: 56 },
                            minHeight: 52,
                            borderRadius: 2,
                            textDecoration: 'none',
                            color: active ? 'primary.main' : 'text.secondary',
                            transition: 'color 0.2s ease, background-color 0.2s ease',
                            '&:hover': { backgroundColor: 'action.hover' },
                        }}
                    >
                        <Badge
                            badgeContent={item.badge || 0}
                            color="error"
                            sx={{ '& .MuiBadge-badge': { transform: 'scale(0.9)' } }}
                        >
                            <Icon sx={{ fontSize: 24 }} />
                        </Badge>
                        <Typography
                            variant="caption"
                            sx={{
                                fontSize: '0.68rem',
                                fontWeight: active ? 700 : 500,
                                mt: 0.25,
                                lineHeight: 1.2,
                            }}
                        >
                            {item.label}
                        </Typography>
                    </Box>
                );
            })}
        </Paper>
    );
};

export default MobileBottomNav;
