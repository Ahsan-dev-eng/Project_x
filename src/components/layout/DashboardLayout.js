import React, { useState } from 'react';
import {
    Box,
    Drawer,
    List,
    ListItemButton,
    ListItemIcon,
    ListItemText,
    IconButton,
    Toolbar,
    AppBar,
    Typography,
    Divider,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';

const drawerWidth = 264;

/**
 * SaaS-style dashboard shell.
 * - `md`+  : permanent, collapsible sidebar
 * - `xs/sm`: temporary drawer that slides over the content
 */
const DashboardLayout = ({ menuItems, activePath, onNavigate, title = 'Dashboard', children }) => {
    const [mobileOpen, setMobileOpen] = useState(false);
    const [collapsed, setCollapsed] = useState(false);

    const handleDrawerToggle = () => {
        setMobileOpen((prev) => !prev);
    };

    const drawerContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Toolbar
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: collapsed ? 'center' : 'space-between',
                    px: collapsed ? 1 : 2,
                    borderBottom: '1px solid',
                    borderColor: 'divider',
                }}
            >
                {!collapsed && (
                    <Typography variant="h6" sx={{ fontWeight: 800, color: 'primary.main' }}>
                        MediMart
                    </Typography>
                )}
                <IconButton
                    onClick={() => setCollapsed((prev) => !prev)}
                    aria-label={collapsed ? 'expand sidebar' : 'collapse sidebar'}
                    sx={{ display: { xs: 'none', md: 'inline-flex' } }}
                >
                    {collapsed ? <ChevronRightIcon /> : <ChevronLeftIcon />}
                </IconButton>
            </Toolbar>
            <Divider />
            <List sx={{ px: 1.5, py: 2, flexGrow: 1 }}>
                {menuItems.map((item) => {
                    const isActive = activePath === item.path;
                    return (
                        <ListItemButton
                            key={item.text}
                            selected={isActive}
                            onClick={() => {
                                onNavigate?.(item);
                                setMobileOpen(false);
                            }}
                            aria-current={isActive ? 'page' : undefined}
                            sx={{
                                borderRadius: 2,
                                mb: 0.5,
                                minHeight: 44,
                                justifyContent: collapsed ? 'center' : 'initial',
                                px: collapsed ? 1 : 2,
                                '&.Mui-selected': {
                                    bgcolor: 'rgba(15, 118, 110, 0.1)',
                                    color: 'primary.main',
                                    '&:hover': { bgcolor: 'rgba(15, 118, 110, 0.14)' },
                                },
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    minWidth: collapsed ? 0 : 40,
                                    mr: collapsed ? 0 : 1,
                                    justifyContent: 'center',
                                    color: isActive ? 'primary.main' : 'text.secondary',
                                }}
                            >
                                {item.icon}
                            </ListItemIcon>
                            {!collapsed && (
                                <ListItemText
                                    primary={item.text}
                                    primaryTypographyProps={{ fontWeight: isActive ? 700 : 500 }}
                                />
                            )}
                        </ListItemButton>
                    );
                })}
            </List>
        </Box>
    );



    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
            <AppBar
                position="fixed"
                sx={{
                    zIndex: (theme) => theme.zIndex.drawer + 1,
                    width: { md: collapsed ? 'calc(100% - 80px)' : `calc(100% - ${drawerWidth}px)` },
                    ml: { md: collapsed ? '80px' : `${drawerWidth}px` },
                    transition: (theme) => theme.transitions.create(['width', 'margin']),
                }}
            >
                <Toolbar sx={{ gap: 2 }}>
                    <IconButton
                        color="inherit"
                        edge="start"
                        aria-label="open navigation menu"
                        onClick={handleDrawerToggle}
                        sx={{ display: { md: 'none' }, color: 'primary.main' }}
                    >
                        <MenuIcon />
                    </IconButton>
                    <Typography variant="h6" sx={{ fontWeight: 700, flexGrow: 1 }}>
                        {title}
                    </Typography>
                </Toolbar>
            </AppBar>

            <Drawer
                variant="temporary"
                open={mobileOpen}
                onClose={handleDrawerToggle}
                ModalProps={{ keepMounted: true }}
                sx={{
                    display: { xs: 'block', md: 'none' },
                    '& .MuiDrawer-paper': { width: drawerWidth },
                }}
            >
                {drawerContent}
            </Drawer>

            <Drawer
                variant="permanent"
                open
                sx={{
                    display: { xs: 'none', md: 'block' },
                    width: collapsed ? 80 : drawerWidth,
                    flexShrink: 0,
                    '& .MuiDrawer-paper': {
                        width: collapsed ? 80 : drawerWidth,
                        boxSizing: 'border-box',
                        overflowX: 'hidden',
                        transition: (theme) => theme.transitions.create('width', {
                            easing: theme.transitions.easing.sharp,
                            duration: theme.transitions.duration.enteringScreen,
                        }),
                    },
                }}
            >
                {drawerContent}
            </Drawer>

            <Box
                component="main"
                sx={{
                    flexGrow: 1,
                    width: { md: collapsed ? 'calc(100% - 80px)' : `calc(100% - ${drawerWidth}px)` },
                    minWidth: 0,
                    p: { xs: 2, sm: 3 },
                    pb: { xs: 10, md: 4 },
                }}
            >
                <Toolbar />
                {children}
            </Box>
        </Box>
    );
};

export default DashboardLayout;
