import React from 'react';
import {
    Box, Divider, IconButton, List, ListItem, ListItemButton, ListItemText, Stack, Typography, Badge,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import LocalPharmacyIcon from '@mui/icons-material/LocalPharmacy';
import LogoutIcon from '@mui/icons-material/Logout';
import LoginIcon from '@mui/icons-material/Login';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import { NavLink } from 'react-router-dom';
import { colors } from '../../theme/tokens';

/** Shared styling for drawer navigation entries. */
export const drawerLinkSx = {
    borderRadius: 2,
    px: 2,
    py: 1.5,
    color: 'text.primary',
    '&.active': {
        color: 'primary.main',
        fontWeight: 700,
        bgcolor: 'rgba(15, 118, 110, 0.08)',
    },
    '&:hover': { bgcolor: 'action.hover' },
};

/**
 * Slide-out navigation drawer used on mobile (`xs`/`sm`).
 */
const NavDrawer = ({ items, user, cartCount, onClose, onLogout }) => (
    <Box sx={{ width: '100%', height: '100%', overflowY: 'auto', bgcolor: 'background.paper' }}>
        <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ p: 2.5, color: 'common.white', bgcolor: 'primary.dark' }}
        >
            <Stack direction="row" spacing={1.25} alignItems="center">
                <Box
                    aria-hidden="true"
                    sx={{ display: 'grid', placeItems: 'center', width: 40, height: 40, borderRadius: 2, color: 'primary.dark', bgcolor: 'secondary.light' }}
                >
                    <LocalPharmacyIcon />
                </Box>
                <Box>
                    <Typography variant="h6" sx={{ color: 'inherit', fontWeight: 800 }}>
                        MediMart
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.75)' }}>
                        Healthcare marketplace
                    </Typography>
                </Box>
            </Stack>
            <IconButton
                onClick={onClose}
                aria-label="close navigation"
                sx={{
                    color: 'inherit',
                    // The global brand-teal focus ring is not perceivable on the
                    // dark drawer header, so keyboard focus uses the soft accent.
                    '&.Mui-focusVisible': {
                        outline: `2px solid ${colors.accentSoft}`,
                        outlineOffset: 2,
                    },
                }}
            >
                <CloseIcon />
            </IconButton>
        </Stack>

        <List sx={{ p: 2 }}>
            {items.map((item) => {
                const Icon = item.icon;
                return (
                    <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
                        <ListItemButton component={NavLink} to={item.path} onClick={onClose} sx={drawerLinkSx}>
                            <Icon sx={{ mr: 2, fontSize: 22, color: 'inherit' }} />
                            <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{ fontWeight: 600 }}
                            />
                            {item.path === '/purchase' && cartCount > 0 && (
                                <Badge badgeContent={cartCount} color="error" />
                            )}
                        </ListItemButton>
                    </ListItem>
                );
            })}

            <Divider sx={{ my: 2 }} />

            {user?.email ? (
                <ListItem disablePadding>
                    <ListItemButton onClick={onLogout} sx={drawerLinkSx}>
                        <LogoutIcon sx={{ mr: 2, fontSize: 22 }} />
                        <Typography component="p" sx={{ fontWeight: 600 }}>Log out</Typography>
                    </ListItemButton>
                </ListItem>
            ) : (
                <>
                    <ListItem disablePadding sx={{ mb: 0.5 }}>
                        <ListItemButton component={NavLink} to="/login" onClick={onClose} sx={drawerLinkSx}>
                            <LoginIcon sx={{ mr: 2, fontSize: 22 }} />
                            <Typography component="p" sx={{ fontWeight: 600 }}>Log in</Typography>
                        </ListItemButton>
                    </ListItem>
                    <ListItem disablePadding>
                        <ListItemButton
                            component={NavLink}
                            to="/register"
                            onClick={onClose}
                            sx={{ ...drawerLinkSx, color: 'primary.dark', bgcolor: 'rgba(20, 184, 166, 0.14)' }}
                        >
                            <PersonAddIcon sx={{ mr: 2, fontSize: 22 }} />
                            <Typography component="p" sx={{ fontWeight: 700 }}>Create account</Typography>
                        </ListItemButton>
                    </ListItem>
                </>
            )}
        </List>
    </Box>
);

export default NavDrawer;
