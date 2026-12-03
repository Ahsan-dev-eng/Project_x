import React from 'react';
import {
    Box, Divider, IconButton, List, ListItem, ListItemText, Stack, Typography, Badge,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { NavLink } from 'react-router-dom';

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
    <Box sx={{ p: 3, minWidth: 280, height: '100%' }}>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
            <Typography variant="h5" sx={{ color: 'primary.main', fontWeight: 800 }}>
                MediMart
            </Typography>
            <IconButton onClick={onClose} aria-label="close navigation" sx={{ display: { sm: 'none' } }}>
                <CloseIcon />
            </IconButton>
        </Stack>

        <Divider sx={{ mb: 2 }} />

        <List>
            {items.map((item) => {
                const Icon = item.icon;
                return (
                    <ListItem
                        key={item.path}
                        component={NavLink}
                        to={item.path}
                        disablePadding
                        sx={{ mb: 0.5 }}
                        onClick={onClose}
                    >
                        <ListItem sx={drawerLinkSx}>
                            <Icon sx={{ mr: 2, fontSize: 22, color: 'inherit' }} />
                            <ListItemText
                                primary={item.label}
                                primaryTypographyProps={{ fontWeight: 600 }}
                            />
                            {item.path === '/purchase' && cartCount > 0 && (
                                <Badge badgeContent={cartCount} color="error" />
                            )}
                        </ListItem>
                    </ListItem>
                );
            })}

            <Divider sx={{ my: 2 }} />

            {user?.email ? (
                <ListItem disablePadding component="div">
                    <ListItem onClick={onLogout} sx={{ ...drawerLinkSx, cursor: 'pointer' }}>
                        <Typography sx={{ fontWeight: 600 }}>Log out</Typography>
                    </ListItem>
                </ListItem>
            ) : (
                <ListItem component={NavLink} to="/login" disablePadding onClick={onClose}>
                    <ListItem sx={drawerLinkSx}>
                        <Typography sx={{ fontWeight: 600 }}>Log in</Typography>
                    </ListItem>
                </ListItem>
            )}
        </List>
    </Box>
);

export default NavDrawer;
