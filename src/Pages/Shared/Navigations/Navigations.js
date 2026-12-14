import React, { useState } from 'react';
import {
    AppBar, Toolbar, Typography, Button, IconButton, Drawer, TextField,
    Box, Container, Badge, Stack,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import Home from '@mui/icons-material/Home';
import Search from '@mui/icons-material/Search';
import ShoppingCart from '@mui/icons-material/ShoppingCart';
import MedicalServices from '@mui/icons-material/MedicalServices';
import Dashboard from '@mui/icons-material/Dashboard';
import LocalHospital from '@mui/icons-material/LocalHospital';
import LocalPharmacy from '@mui/icons-material/LocalPharmacy';
import { NavLink, useNavigate } from 'react-router-dom';
import NavDrawer from '../../../components/layout/NavDrawer';
import useAuth from '../../../Hooks/useAuth';
import { useCart } from '../../../Context/CartProvider';
import swal from '../../../services/notification';

const navItems = [
    { label: 'Home', path: '/home', icon: Home },
    { label: 'Explore', path: '/explore', icon: Search },
    { label: 'Cart', path: '/purchase', icon: ShoppingCart },
    { label: 'Doctors', path: '/doctors', icon: MedicalServices },
];

const Navigations = () => {
    const { user, logout, role, doctorVerificationStatus } = useAuth();
    const { count } = useCart();
    const navigate = useNavigate();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    const toggleDrawer = () => setMobileOpen((prev) => !prev);

    const handleSearch = (e) => {
        e.preventDefault();
        const query = searchQuery.trim();
        if (query) {
            navigate(`/search/${encodeURIComponent(query)}`);
            setSearchQuery('');
        }
    };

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

        setMobileOpen(false);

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

    /**
     * The Doctor Dashboard is offered ONLY to an APPROVED doctor account
     * (backend role Doctor AND verification status approved), so an ordinary
     * User, an administrator, a pending applicant and a suspended doctor never
     * see the link. Both values come from the shared auth state.
     */
    const isApprovedDoctor = role === 'Doctor' && doctorVerificationStatus === 'approved';

    const items = user?.email
        ? [
            ...navItems,
            ...(isApprovedDoctor
                ? [{ label: 'Doctor Dashboard', path: '/doctor/dashboard', icon: LocalHospital }]
                : []),
            // An approved doctor reaches the Doctor Dashboard through the link
            // above, so the generic Dashboard entry would only duplicate it.
            // Every other account keeps the generic entry, including a doctor
            // whose application is not approved, because that dashboard still
            // shows the application status.
            ...(!isApprovedDoctor ? [{ label: 'Dashboard', path: '/dashboard', icon: Dashboard }] : []),
        ]
        : navItems;

    return (
        <Box sx={{ flexGrow: 1 }}>
            <AppBar position="sticky">
                <Container maxWidth="xl">
                    <Toolbar sx={{ minHeight: { xs: 64, md: 72 }, py: 1, gap: 2 }}>
                        <Stack
                            component={NavLink}
                            to="/home"
                            direction="row"
                            spacing={1}
                            alignItems="center"
                            aria-label="MediMart home"
                            sx={{ color: 'primary.main', textDecoration: 'none', mr: { xs: 'auto', md: 1 } }}
                        >
                            <Box
                                aria-hidden="true"
                                sx={{
                                    display: 'grid',
                                    placeItems: 'center',
                                    width: 40,
                                    height: 40,
                                    borderRadius: 2,
                                    color: 'primary.dark',
                                    bgcolor: 'secondary.light',
                                }}
                            >
                                <LocalPharmacy />
                            </Box>
                            <Typography variant="h5" sx={{ fontWeight: 800, color: 'primary.dark' }}>
                                MediMart
                            </Typography>
                        </Stack>

                        {/* Search: full on desktop, hidden on mobile */}
                        <Box
                            component="form"
                            role="search"
                            aria-label="Navigation medicine search"
                            onSubmit={handleSearch}
                            sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1, flexGrow: 1, maxWidth: 520, mx: 2 }}
                        >
                            <TextField
                                variant="outlined"
                                placeholder="Search medicines…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                size="small"
                                fullWidth
                                inputProps={{ 'aria-label': 'Search medicines' }}
                            />
                            <Button type="submit" variant="contained" sx={{ minHeight: 40, px: 2.5 }}>
                                Search
                            </Button>
                        </Box>

                        {/* Signed-out visitors keep the login/register pair in the
                            compact header row, exactly where it has always been. */}
                        {!user?.email && (
                            <Stack direction="row" spacing={1} sx={{ display: { xs: 'none', md: 'flex' }, flexShrink: 0 }}>
                                <Button component={NavLink} to="/login" sx={{ color: 'text.primary', fontWeight: 600 }}>
                                    Log in
                                </Button>
                                <Button component={NavLink} to="/register" variant="contained">
                                    Create account
                                </Button>
                            </Stack>
                        )}

                        {/* Signed-in visitors get Log out pinned to the far-right edge
                            of the bar. `margin-left: auto` absorbs the spare width so
                            the action stays right-aligned without crowding the search
                            form or the logo. */}
                        {user?.email && (
                            <Box sx={{ display: { xs: 'none', md: 'flex' }, flexShrink: 0, ml: 'auto' }}>
                                <Button onClick={handleLogout} sx={{ color: 'text.primary', fontWeight: 600 }}>
                                    Log out
                                </Button>
                            </Box>
                        )}

                        {/* Mobile menu trigger */}
                        <IconButton
                            color="inherit"
                            aria-label="open navigation menu"
                            edge="end"
                            onClick={toggleDrawer}
                            sx={{ display: { xs: 'inline-flex', md: 'none' }, color: 'primary.main' }}
                        >
                            <MenuIcon />
                        </IconButton>
                    </Toolbar>
                    <Box
                        component="nav"
                        aria-label="Public navigation"
                        sx={{ display: { xs: 'none', md: 'block' }, borderTop: '1px solid', borderColor: 'divider', py: 0.5 }}
                    >
                        <Stack direction="row" spacing={0.5} useFlexGap flexWrap="wrap" justifyContent="center">
                            {items.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <Button
                                        key={item.path}
                                        component={NavLink}
                                        to={item.path}
                                        startIcon={
                                            item.path === '/purchase' ? (
                                                <Badge badgeContent={count} color="error">
                                                    <ShoppingCart fontSize="small" />
                                                </Badge>
                                            ) : (
                                                <Icon fontSize="small" />
                                            )
                                        }
                                        sx={{
                                            color: 'text.secondary',
                                            fontWeight: 600,
                                            minHeight: 44,
                                            px: 1.75,
                                            '&.active': {
                                                color: 'primary.dark',
                                                bgcolor: 'rgba(20, 184, 166, 0.12)',
                                            },
                                        }}
                                    >
                                        {item.label}
                                    </Button>
                                );
                            })}
                        </Stack>
                    </Box>
                </Container>
            </AppBar>

            <Drawer
                anchor="right"
                open={mobileOpen}
                onClose={toggleDrawer}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': { width: { xs: '85vw', sm: 320 }, maxWidth: 320 },
                }}
            >
                <NavDrawer
                    items={items}
                    user={user}
                    cartCount={count}
                    onClose={toggleDrawer}
                    onLogout={handleLogout}
                />
            </Drawer>
        </Box>
    );
};

export default Navigations;
