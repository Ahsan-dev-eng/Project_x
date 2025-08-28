import React, { useState, useEffect } from 'react';
import {
    AppBar,
    Toolbar,
    Typography,
    Button,
    IconButton,
    Drawer,
    List,
    ListItem,
    ListItemText,
    TextField,
    Box,
    Container,
    Badge,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import Home from '@mui/icons-material/Home';
import Search from '@mui/icons-material/Search';
import ShoppingCart from '@mui/icons-material/ShoppingCart';
import MedicalServices from '@mui/icons-material/MedicalServices';
import Dashboard from '@mui/icons-material/Dashboard';
import { NavLink, useNavigate } from 'react-router-dom';
import axios from 'axios';
import useAuth from '../../../Hooks/useAuth';

const Navigations = () => {
    const { user, token, admin, logout } = useAuth();
    const navigate = useNavigate();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [cartCount, setCartCount] = useState(0);

    useEffect(() => {
        const updateCartCount = async () => {
            if (!user?.email || !token) {
                setCartCount(0);
                return;
            }
            try {
                const response = await axios.get('http://localhost:3001/cart', {
                    headers: { Authorization: `Bearer ${token}` },
                });
                const totalItems = response.data.reduce((sum, item) => sum + (item.quantity || 0), 0);
                setCartCount(totalItems);
            } catch (error) {
                console.error('Error fetching cart count:', error);
                setCartCount(0);
            }
        };
        updateCartCount();
        window.addEventListener('cartUpdated', updateCartCount);
        return () => window.removeEventListener('cartUpdated', updateCartCount);
    }, [user?.email, token]);

    const handleDrawerToggle = () => {
        setMobileOpen(!mobileOpen);
    };

    const handleSearch = (e) => {
        e.preventDefault();
        if (searchQuery.trim()) {
            console.log('Search query:', searchQuery);
            // TODO: Verify that the /search route exists and handles the query correctly
            navigate(`/search/${encodeURIComponent(searchQuery)}`);
            setSearchQuery('');
        }
    };

    const handleLogout = async () => {
        try {
            await logout();
            setCartCount(0); // Immediate reset
            navigate('/login');
            handleDrawerToggle();
        } catch (error) {
            console.error('Logout error:', error);
        }
    };

    const navItems = [
        { label: 'Home', path: '/home', icon: Home },
        { label: 'Explore', path: '/explore', icon: Search },
        { label: 'Cart', path: '/purchase', icon: ShoppingCart },
        { label: 'Doctors', path: '/doctors', icon: MedicalServices },
        ...(user?.email ? [{ label: 'Dashboard', path: '/dashboard', icon: Dashboard }] : []),
    ];

    const drawer = (
        <Box sx={{ p: 3, bgcolor: '#fff', minWidth: 280, height: '100%', boxShadow: '0 6px 24px rgba(0,0,0,0.12)' }}>
            <Typography
                variant="h5"
                sx={{
                    mb: 3,
                    color: '#1d4ed8',
                    fontWeight: 900,
                    letterSpacing: '-0.03em',
                    background: 'linear-gradient(to right, #1d4ed8, #60a5fa)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    animation: 'fadeIn 0.7s ease-in-out',
                }}
            >
                Medi Mart
            </Typography>
            <List>
                {navItems.map((item) => (
                    <ListItem
                        key={item.path}
                        component={NavLink}
                        to={item.path}
                        sx={{
                            color: '#1f2937',
                            py: 1.8,
                            borderRadius: 2,
                            transition: 'all 0.3s ease',
                            '&.active': { color: '#1d4ed8', fontWeight: 700, bgcolor: '#eff6ff' },
                            '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af' },
                        }}
                        onClick={handleDrawerToggle}
                    >
                        <ListItemText
                            primary={item.label}
                            primaryTypographyProps={{ fontSize: '1.15rem', fontWeight: 600 }}
                        />
                        {item.icon && (
                            <Badge badgeContent={item.path === '/purchase' ? cartCount : 0} color="error" sx={{ ml: 2 }}>
                                <item.icon sx={{ fontSize: 26, color: item.path === '/purchase' && cartCount > 0 ? '#ef4444' : '#1d4ed8' }} />
                            </Badge>
                        )}
                    </ListItem>
                ))}
                {user?.email ? (
                    <ListItem
                        sx={{
                            py: 1.8,
                            borderRadius: 2,
                            transition: 'all 0.3s ease',
                            '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af' },
                        }}
                    >
                        <Button
                            onClick={handleLogout}
                            sx={{
                                color: '#1f2937',
                                textTransform: 'none',
                                fontWeight: 600,
                                fontSize: '1.15rem',
                                width: '100%',
                                justifyContent: 'flex-start',
                                '&:hover': { bgcolor: 'transparent', color: '#1e40af' },
                            }}
                        >
                            Logout
                        </Button>
                    </ListItem>
                ) : (
                    <ListItem
                        component={NavLink}
                        to="/login"
                        sx={{
                            color: '#1f2937',
                            py: 1.8,
                            borderRadius: 2,
                            transition: 'all 0.3s ease',
                            '&.active': { color: '#1d4ed8', fontWeight: 700, bgcolor: '#eff6ff' },
                            '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af' },
                        }}
                        onClick={handleDrawerToggle}
                    >
                        <ListItemText
                            primary="Login"
                            primaryTypographyProps={{ fontSize: '1.15rem', fontWeight: 600 }}
                        />
                    </ListItem>
                )}
            </List>
        </Box>
    );

    return (
        <Box sx={{ flexGrow: 1 }}>
            <style jsx>{`
                @keyframes fadeIn {
                    from { opacity: 0; transform: translateY(10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .fade-in {
                    animation: fadeIn 0.7s ease-in-out;
                }
            `}</style>
            <AppBar
                position="sticky"
                sx={{
                    bgcolor: 'linear-gradient(to right, #ffffff, #f8fafc)',
                    color: '#1f2937',
                    boxShadow: '0 6px 24px rgba(0,0,0,0.12)',
                    borderBottom: '1px solid #dbeafe',
                }}
            >
                <Container maxWidth="xl">
                    <Toolbar sx={{ py: 2 }}>
                        <Typography
                            variant="h5"
                            component={NavLink}
                            to="/home"
                            sx={{
                                flexGrow: 1,
                                color: '#1d4ed8',
                                textDecoration: 'none',
                                fontWeight: 900,
                                fontStyle: 'italic',
                                letterSpacing: '-0.03em',
                                background: 'linear-gradient(to right, #abbdf0ff, #60a5fa)',
                                WebkitBackgroundClip: 'text',
                                WebkitTextFillColor: 'transparent',
                                transition: 'opacity 0.3s ease',
                                '&:hover': { opacity: 0.9 },
                                animation: 'fadeIn 0.7s ease-in-out',
                            }}
                        >
                            Medi Mart
                        </Typography>
                        <Box sx={{ display: { xs: 'none', sm: 'flex' }, gap: 3, alignItems: 'center' }}>
                            <Box
                                component="form"
                                onSubmit={handleSearch}
                                sx={{ display: 'flex', alignItems: 'center', mr: 4 }}
                            >
                                <TextField
                                    variant="outlined"
                                    placeholder="Search medicines..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    size="small"
                                    sx={{
                                        '& .MuiOutlinedInput-root': {
                                            borderRadius: 3,
                                            bgcolor: '#f8fafc',
                                            transition: 'all 0.3s ease',
                                            '&:hover fieldset': { borderColor: '#1d4ed8' },
                                            '&.Mui-focused fieldset': { borderColor: '#1d4ed8', boxShadow: '0 0 8px rgba(29, 78, 216, 0.3)' },
                                        },
                                        '& .MuiInputBase-input': { py: 1.3, fontSize: '0.95rem', color: '#1f2937' },
                                        width: 220,
                                    }}
                                />
                                <Button
                                    type="submit"
                                    variant="contained"
                                    sx={{
                                        ml: 1.5,
                                        bgcolor: '#1d4ed8',
                                        '&:hover': { bgcolor: '#1e40af' },
                                        borderRadius: 3,
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        px: 3,
                                        py: 1.3,
                                        boxShadow: '0 3px 12px rgba(0,0,0,0.15)',
                                        transition: 'all 0.3s ease',
                                    }}
                                >
                                    Search
                                </Button>
                            </Box>
                            {navItems.map((item) => (
                                <Button
                                    key={item.path}
                                    component={NavLink}
                                    to={item.path}
                                    sx={{
                                        color: '#1f2937',
                                        textTransform: 'none',
                                        fontSize: '1.1rem',
                                        fontWeight: 600,
                                        borderRadius: 3,
                                        px: 2.5,
                                        py: 1.2,
                                        transition: 'all 0.3s ease',
                                        '&.active': { color: '#1d4ed8', fontWeight: 700, bgcolor: '#eff6ff' },
                                        '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' },
                                    }}
                                    startIcon={
                                        item.icon ? (
                                            item.path === '/purchase' ? (
                                                <Badge badgeContent={cartCount} color="error">
                                                    <item.icon sx={{ fontSize: 26, color: cartCount > 0 ? '#ef4444' : '#1d4ed8' }} />
                                                </Badge>
                                            ) : (
                                                <Badge>
                                                    <item.icon sx={{ fontSize: 26, color: '#1d4ed8' }} />
                                                </Badge>
                                            )
                                        ) : null
                                    }
                                >
                                    {item.label}
                                </Button>
                            ))}
                            {user?.email ? (
                                <Button
                                    onClick={handleLogout}
                                    sx={{
                                        color: '#1f2937',
                                        textTransform: 'none',
                                        fontSize: '1.1rem',
                                        fontWeight: 600,
                                        borderRadius: 3,
                                        px: 2.5,
                                        py: 1.2,
                                        transition: 'all 0.3s ease',
                                        '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' },
                                    }}
                                >
                                    Logout
                                </Button>
                            ) : (
                                <Button
                                    component={NavLink}
                                    to="/login"
                                    sx={{
                                        color: '#1f2937',
                                        textTransform: 'none',
                                        fontSize: '1.1rem',
                                        fontWeight: 600,
                                        borderRadius: 3,
                                        px: 2.5,
                                        py: 1.2,
                                        transition: 'all 0.3s ease',
                                        '&:hover': { bgcolor: '#f1f5f9', color: '#1e40af', boxShadow: '0 2px 8px rgba(0,0,0,0.1)' },
                                    }}
                                >
                                    Login
                                </Button>
                            )}
                        </Box>
                        <IconButton
                            color="inherit"
                            aria-label="open drawer"
                            edge="end"
                            onClick={handleDrawerToggle}
                            sx={{ display: { sm: 'none' }, color: '#1d4ed8' }}
                        >
                            <MenuIcon sx={{ fontSize: 34 }} />
                        </IconButton>
                    </Toolbar>
                </Container>
            </AppBar>
            <Drawer
                anchor="right"
                open={mobileOpen}
                onClose={handleDrawerToggle}
                sx={{
                    '& .MuiDrawer-paper': {
                        bgcolor: '#fff',
                        boxShadow: '0 6px 24px rgba(0,0,0,0.15)',
                        transition: 'transform 0.3s ease-in-out',
                    },
                    display: { xs: 'block', sm: 'none' },
                }}
            >
                {drawer}
            </Drawer>
        </Box>
    );
};

export default Navigations;