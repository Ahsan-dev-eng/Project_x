import React, { useState } from 'react';
import {
    AppBar,
    Avatar,
    Box,
    Divider,
    Drawer,
    IconButton,
    InputAdornment,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    Menu,
    MenuItem,
    Popover,
    TextField,
    Toolbar,
    Tooltip,
    Typography,
} from '@mui/material';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloseIcon from '@mui/icons-material/Close';
import LogoutIcon from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsNoneIcon from '@mui/icons-material/NotificationsNone';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import HomeIcon from '@mui/icons-material/Home';
import SearchIcon from '@mui/icons-material/Search';
import { useNavigate } from 'react-router-dom';
import useAuth from '../../Hooks/useAuth';
import swal from '../../services/notification';
import { colors, elevation, layout } from '../../theme/tokens';

const drawerWidth = layout.sidebarWidth;
const collapsedDrawerWidth = layout.collapsedSidebarWidth;

/**
 * SaaS-style dashboard shell.
 * - `md`+  : permanent, collapsible sidebar
 * - `xs/sm`: temporary drawer that slides over the content
 */
const DashboardLayout = ({ menuItems, onNavigate, title = 'Dashboard', children }) => {
    const navigate = useNavigate();
    const { user, profile, role, admin, logout, doctorVerificationStatus } = useAuth();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [notificationAnchor, setNotificationAnchor] = useState(null);
    const [accountAnchor, setAccountAnchor] = useState(null);

    const notificationOpen = Boolean(notificationAnchor);
    const accountOpen = Boolean(accountAnchor);
    const displayName = profile?.name || user?.displayName || 'MediMart account';
    const accountEmail = profile?.email || user?.email || '';
    const accountRole = admin ? 'Admin' : role || '';
    const initialsSource = profile?.name || user?.displayName || accountEmail;
    const accountInitials = initialsSource
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toUpperCase() || 'A';

    const handleDrawerToggle = () => {
        setMobileOpen((prev) => !prev);
    };

    const handleSearch = (event) => {
        event.preventDefault();
        const query = searchQuery.trim();
        if (!query) return;

        navigate(`/search/${encodeURIComponent(query)}`);
        setSearchQuery('');
    };

    // Match the established dashboard sign-out flow, including its failure
    // notification and successful redirect, without changing session handling.
    const handleLogout = async () => {
        setAccountAnchor(null);
        const result = await logout().catch((error) => {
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

    const handleDoctorProfile = () => {
        setAccountAnchor(null);
        navigate('/doctor/dashboard/profile');
    };

    const drawerContent = (isCollapsed = collapsed) => (
        <Box
            data-mobile-open={mobileOpen ? 'true' : 'false'}
            onKeyDown={(event) => {
                if (event.key !== 'Escape' || !mobileOpen) return;
                event.preventDefault();
                event.stopPropagation();
                setMobileOpen(false);
            }}
            sx={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                bgcolor: colors.sidebar,
                color: 'common.white',
            }}
        >
            <Toolbar
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: isCollapsed ? 'center' : 'space-between',
                    px: isCollapsed ? 1 : 2.5,
                    minHeight: layout.headerHeight,
                    borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                }}
            >
                {!isCollapsed && (
                    <Typography variant="h6" sx={{ fontWeight: 800, color: 'common.white' }}>
                        MediMart
                    </Typography>
                )}
                <IconButton
                    onClick={() => setCollapsed((prev) => !prev)}
                    aria-label={collapsed ? 'expand sidebar' : 'collapse sidebar'}
                    aria-expanded={!collapsed}
                    sx={{
                        display: { xs: 'none', md: 'inline-flex' },
                        color: 'common.white',
                        '&:hover': { bgcolor: colors.sidebarHover },
                        // The global focus ring uses the brand teal, which is too
                        // close to the dark sidebar to be perceivable. A soft
                        // accent outline keeps keyboard focus visible here.
                        '&.Mui-focusVisible': {
                            outline: `2px solid ${colors.accentSoft}`,
                            outlineOffset: 2,
                        },
                    }}
                >
                    {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
                </IconButton>
            </Toolbar>
            <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.12)' }} />
            <List
                aria-label="Dashboard navigation"
                sx={{ px: 1.25, py: 2, flexGrow: 1, overflowY: 'auto' }}
            >
                {/* The public homepage shortcut is offered on phones only.
                    The desktop sidebar is permanently visible there, so the
                    same destination is reached through the AppBar action
                    instead of being listed a second time in the menu. */}
                <ListItemButton
                    key="home"
                    selected={false}
                    onClick={() => {
                        navigate('/');
                        setMobileOpen(false);
                    }}
                    aria-label="Home"
                    sx={{
                        display: { xs: 'block', md: 'none' },
                        borderRadius: 1.5,
                        mb: 0.5,
                        minHeight: 44,
                        px: 2,
                        color: 'rgba(255, 255, 255, 0.76)',
                        '&:hover': {
                            bgcolor: colors.sidebarHover,
                            color: 'common.white',
                        },
                        // A soft accent outline replaces the global brand
                        // teal ring, which is not perceivable on the dark
                        // sidebar background.
                        '&.Mui-focusVisible': {
                            outline: `2px solid ${colors.accentSoft}`,
                            outlineOffset: 2,
                        },
                    }}
                >
                    <ListItemIcon
                        sx={{
                            minWidth: 40,
                            mr: 1,
                            justifyContent: 'center',
                            color: 'inherit',
                        }}
                    >
                        <HomeIcon />
                    </ListItemIcon>
                    <ListItemText
                        primary="Home"
                        primaryTypographyProps={{
                            fontWeight: 500,
                            color: 'inherit',
                        }}
                    />
                </ListItemButton>
                {menuItems.map((item) => {
                    const isActive = Boolean(item.active);
                    const Icon = item.icon;
                    const icon = React.isValidElement(Icon) ? Icon : <Icon />;
                    const button = (
                        <ListItemButton
                            key={item.text}
                            selected={isActive}
                            onClick={() => {
                                onNavigate?.(item);
                                setMobileOpen(false);
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            aria-label={item.text}
                            sx={{
                                borderRadius: 1.5,
                                mb: 0.5,
                                minHeight: 44,
                                justifyContent: isCollapsed ? 'center' : 'initial',
                                px: isCollapsed ? 1 : 2,
                                color: 'rgba(255, 255, 255, 0.76)',
                                '&:hover': {
                                    bgcolor: colors.sidebarHover,
                                    color: 'common.white',
                                },
                                // A soft accent outline replaces the global brand
                                // teal ring, which is not perceivable on the dark
                                // sidebar background.
                                '&.Mui-focusVisible': {
                                    outline: `2px solid ${colors.accentSoft}`,
                                    outlineOffset: 2,
                                },
                                '&.Mui-selected': {
                                    bgcolor: colors.sidebarActive,
                                    color: colors.accentSoft,
                                    '&:hover': { bgcolor: colors.sidebarHover },
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    minWidth: isCollapsed ? 0 : 40,
                                    mr: isCollapsed ? 0 : 1,
                                    justifyContent: 'center',
                                    color: isActive ? colors.accentSoft : 'inherit',
                                }}
                            >
                                {icon}
                            </ListItemIcon>
                            {!isCollapsed && (
                                <ListItemText
                                    primary={item.text}
                                    primaryTypographyProps={{
                                        fontWeight: isActive ? 700 : 500,
                                        color: 'inherit',
                                    }}
                                />
                            )}
                        </ListItemButton>
                    );

                    return isCollapsed ? (
                        <Tooltip key={item.text} title={item.text} placement="right">
                            {button}
                        </Tooltip>
                    ) : button;
                })}
            </List>
        </Box>
    );

    return (
        <Box
            sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}
            data-sidebar-state={collapsed ? 'collapsed' : 'expanded'}
            data-testid="dashboard-layout-shell"
        >
            <AppBar
                position="fixed"
                sx={{
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    width: {
                        md: collapsed
                            ? `calc(100% - ${collapsedDrawerWidth}px)`
                            : `calc(100% - ${drawerWidth}px)`,
                    },
                    ml: {
                        md: collapsed ? `${collapsedDrawerWidth}px` : `${drawerWidth}px`,
                    },
                    transition: (theme) => theme.transitions.create(['width', 'margin']),
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    boxShadow: elevation.header,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Toolbar
                    sx={{
                        gap: { xs: 0.75, sm: 1.25, md: 2 },
                        minHeight: { xs: 64, md: layout.headerHeight },
                        px: { xs: 1, sm: 2 },
                    }}
                >
                    <IconButton
                        color="inherit"
                        edge="start"
                        aria-label="open navigation menu"
                        aria-controls="dashboard-mobile-navigation"
                        aria-expanded={mobileOpen}
                        onClick={handleDrawerToggle}
                        sx={{ display: { md: 'none' }, color: 'primary.main', flexShrink: 0 }}
                    >
                        <MenuIcon />
                    </IconButton>
                    <Typography
                        variant="h6"
                        component="h1"
                        noWrap
                        sx={{ fontWeight: 700, flexGrow: 1, minWidth: 0 }}
                    >
                        {title}
                    </Typography>

                    <Box
                        component="form"
                        role="search"
                        aria-label="Medicine search"
                        onSubmit={handleSearch}
                        sx={{
                            display: { xs: 'none', md: 'flex' },
                            width: { md: 220, lg: 300 },
                            minWidth: 160,
                            flexShrink: 1,
                        }}
                    >
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search medicines"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            inputProps={{ 'aria-label': 'Search medicines' }}
                            InputProps={{
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            type="submit"
                                            size="small"
                                            aria-label="Search medicines"
                                        >
                                            <SearchIcon fontSize="small" />
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            }}
                        />
                    </Box>

                    <Tooltip title="Notifications">
                        <IconButton
                            size="small"
                            aria-label="Notifications"
                            aria-controls={notificationOpen ? 'dashboard-notifications-panel' : undefined}
                            aria-expanded={notificationOpen}
                            aria-haspopup="dialog"
                            onClick={(event) => setNotificationAnchor(event.currentTarget)}
                            sx={{ flexShrink: 0 }}
                        >
                            <NotificationsNoneIcon />
                        </IconButton>
                    </Tooltip>

                    <Tooltip title="Account">
                        <IconButton
                            size="small"
                            aria-label="Open account menu"
                            aria-controls={accountOpen ? 'dashboard-account-menu' : undefined}
                            aria-expanded={accountOpen}
                            aria-haspopup="menu"
                            onClick={(event) => setAccountAnchor(event.currentTarget)}
                            sx={{ flexShrink: 0, p: 0.5 }}
                        >
                            <Avatar
                                alt=""
                                sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 13 }}
                            >
                                {accountInitials}
                            </Avatar>
                        </IconButton>
                    </Tooltip>

                    {/* Desktop shortcut back to the public MediMart homepage.
                        It is placed next to the Account action so it is always
                        visible on `md`+ screens, and it is hidden on phones
                        where the drawer carries the same destination. */}
                    <Tooltip title="Home">
                        <IconButton
                            size="small"
                            aria-label="Home"
                            onClick={() => navigate('/')}
                            sx={{
                                display: { md: 'inline-flex', xs: 'none' },
                                flexShrink: 0,
                                p: 0.5,
                                minWidth: 44,
                                minHeight: 44,
                            }}
                        >
                            <HomeIcon />
                        </IconButton>
                    </Tooltip>
                </Toolbar>
            </AppBar>

            <Popover
                id="dashboard-notifications-panel"
                open={notificationOpen}
                anchorEl={notificationAnchor}
                onClose={() => setNotificationAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                PaperProps={{
                    role: 'dialog',
                    'aria-labelledby': 'dashboard-notifications-title',
                    sx: {
                        width: 320,
                        maxWidth: 'calc(100vw - 32px)',
                        p: 2,
                    },
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Typography id="dashboard-notifications-title" variant="h6" component="h2">
                        Notifications
                    </Typography>
                    <IconButton
                        size="small"
                        aria-label="Close notifications"
                        onClick={() => setNotificationAnchor(null)}
                    >
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Important updates are shown as messages while you use MediMart. Notification history is not available.
                </Typography>
            </Popover>

            <Menu
                id="dashboard-account-menu"
                anchorEl={accountAnchor}
                open={accountOpen}
                onClose={() => setAccountAnchor(null)}
                MenuListProps={{ 'aria-label': 'Account actions' }}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            >
                <Box sx={{ px: 2, py: 1.5, minWidth: 220, maxWidth: 280 }}>
                    <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
                        {displayName}
                    </Typography>
                    {accountEmail && (
                        <Typography variant="body2" color="text.secondary" noWrap>
                            {accountEmail}
                        </Typography>
                    )}
                    {accountRole && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                            {accountRole}
                        </Typography>
                    )}
                </Box>
                <Divider />
                {role === 'Doctor' && !admin && doctorVerificationStatus === 'approved' && (
                    <MenuItem onClick={handleDoctorProfile}>
                        <ListItemIcon>
                            <PersonOutlineIcon fontSize="small" />
                        </ListItemIcon>
                        Doctor profile
                    </MenuItem>
                )}
                <MenuItem onClick={handleLogout}>
                    <ListItemIcon>
                        <LogoutIcon fontSize="small" />
                    </ListItemIcon>
                    Log out
                </MenuItem>
            </Menu>

            <Drawer
                id="dashboard-mobile-navigation"
                data-testid="dashboard-mobile-sidebar"
                variant="temporary"
                open={mobileOpen}
                onClose={handleDrawerToggle}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': {
                        width: layout.mobileDrawerWidth,
                        border: 0,
                        boxShadow: elevation.drawer,
                        backgroundImage: 'none',
                        bgcolor: colors.sidebar,
                    },
                }}
            >
                {drawerContent(false)}
            </Drawer>

            <Drawer
                data-testid="dashboard-desktop-sidebar"
                variant="permanent"
                open
                sx={{
                    display: { xs: 'none', md: 'block' },
                    width: collapsed ? collapsedDrawerWidth : drawerWidth,
                    flexShrink: 0,
                    '& .MuiDrawer-paper': {
                        width: collapsed ? collapsedDrawerWidth : drawerWidth,
                        boxSizing: 'border-box',
                        overflowX: 'hidden',
                        border: 0,
                        backgroundImage: 'none',
                        bgcolor: colors.sidebar,
                        transition: (theme) => theme.transitions.create('width', {
                            easing: theme.transitions.easing.sharp,
                            duration: theme.transitions.duration.enteringScreen,
                        }),
                    },
                }}
            >
                {drawerContent(collapsed)}
            </Drawer>

            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    width: {
                        md: collapsed
                            ? `calc(100% - ${collapsedDrawerWidth}px)`
                            : `calc(100% - ${drawerWidth}px)`,
                    },
                    minWidth: 0,
                    p: { xs: 2, sm: 3, lg: 4 },
                    pb: { xs: 10, md: 4 },
                }}
            >
                <Toolbar sx={{ minHeight: { xs: 64, md: layout.headerHeight } }} />
                {children}
            </Box>
        </Box>
    );
};

export default DashboardLayout;
