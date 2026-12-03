import React from 'react';
import { Box, Card, Chip, Typography } from '@mui/material';

/**
 * Reusable card container that gives every health record list a consistent
 * heading, optional record counter and an optional action slot.
 */
const RecordsPanel = ({ title, subtitle, icon, count, countLabel, action, children, sx }) => (
    <Card sx={{ p: { xs: 2, sm: 3 }, borderRadius: 4, ...sx }}>
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 2,
                mb: children ? 2.5 : 0,
                flexWrap: 'wrap',
            }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                {icon && (
                    <Box sx={{ color: 'primary.main', display: 'flex' }}>{icon}</Box>
                )}
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography variant="caption" color="text.secondary">
                            {subtitle}
                        </Typography>
                    )}
                </Box>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                {typeof count === 'number' && (
                    <Chip
                        size="small"
                        variant="outlined"
                        color="primary"
                        label={countLabel ? `${count} ${countLabel}` : count}
                    />
                )}
                {action}
            </Box>
        </Box>
        {children}
    </Card>
);

export default RecordsPanel;
