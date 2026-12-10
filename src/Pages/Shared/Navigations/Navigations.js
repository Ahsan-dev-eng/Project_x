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
    const { user, logout, role } = useAuth();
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
     * The Doctor Dashboard is offered ONLY to a doctor account, so the
     * navigation of an ordinary User and of an administrator stays exactly
     * as it was. The role comes from the backend profile, never from a
     * client-side flag.
     */
    const items = user?.email
        ? [
            ...navItems,
            ...(role === 'Doctor'
                ? [{ label: 'Doctor Dashboard', path: '/doctor/dashboard', icon: LocalHospital }]
                : []),
            { label: 'Dashboard', path: '/dashboard', icon: Dashboard },
        ]
        : navItems;

    return (
        <Box sx={{ flexGrow: 1 }}>
            <AppBar position="sticky">
                <Container maxWidth="xl">
                    <Toolbar sx={{ py: { xs: 1.5, sm: 2 }, gap: 2 }}>
                        <Typography
                            variant="h5"
                            component={NavLink}
                            to="/home"
                            sx={{
                                fontWeight: 800,
                                color: 'primary.main',
                                textDecoration: 'none',
                                mr: 'auto',
                            }}
                        >
                            MediMart
                        </Typography>

                        {/* Search: full on desktop, hidden on mobile */}
                        <Box
                            component="form"
                            onSubmit={handleSearch}
                            sx={{ display: { xs: 'none', md: 'flex' }, alignItems: 'center', gap: 1.5 }}
                        >
                            <TextField
                                variant="outlined"
                                placeholder="Search medicines…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                size="small"
                                inputProps={{ 'aria-label': 'Search medicines' }}
                                sx={{ width: 260 }}
                            />
                            <Button type="submit" variant="contained" size="large">
                                Search
                            </Button>
                        </Box>

                        {/* Desktop links */}
                        <Stack direction="row" spacing={1} sx={{ display: { xs: 'none', md: 'flex' } }}>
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
                                            color: 'text.primary',
                                            fontWeight: 600,
                                            minHeight: 44,
                                            '&.active': {
                                                color: 'primary.main',
                                                bgcolor: 'rgba(15, 118, 110, 0.08)',
                                            },
                                        }}
                                    >
                                        {item.label}
                                    </Button>
                                );
                            })}
                            {user?.email ? (
                                <Button onClick={handleLogout} sx={{ color: 'text.primary', fontWeight: 600, minHeight: 44 }}>
                                    Log out
                                </Button>
                            ) : (
                                <Button
                                    component={NavLink}
                                    to="/login"
                                    sx={{ color: 'text.primary', fontWeight: 600, minHeight: 44 }}
                                >
                                    Log in
                                </Button>
                            )}
                        </Stack>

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
                </Container>
            </AppBar>

            <Drawer
                anchor="right"
                open={mobileOpen}
                onClose={toggleDrawer}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': { width: 300 },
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
