import React from 'react';
import { Box, Button, Typography } from '@mui/material';

/**
 * Consistent empty state used across every health record screen.
 */
const EmptyState = ({
    icon,
    title,
    description,
    actionLabel,
    onAction,
    actionIcon,
    compact = false,
}) => (
    <Box
        sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            py: compact ? 4 : 7,
            px: 2,
            border: '1px dashed',
            borderColor: 'divider',
            borderRadius: 3,
            bgcolor: 'background.paper',
        }}
    >
        {icon && (
            <Box sx={{ color: 'text.disabled', mb: 1.5, display: 'flex', '& svg': { fontSize: 48 } }}>
                {icon}
            </Box>
        )}
        <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
            {title}
        </Typography>
        {description && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 480 }}>
                {description}
            </Typography>
        )}
        {actionLabel && onAction && (
            <Button
                variant="contained"
                onClick={onAction}
                startIcon={actionIcon}
                sx={{ mt: 3 }}
            >
                {actionLabel}
            </Button>
        )}
    </Box>
);

export default EmptyState;
