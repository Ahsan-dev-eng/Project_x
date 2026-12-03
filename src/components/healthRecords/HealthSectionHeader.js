import React from 'react';
import { Box, Typography } from '@mui/material';

/**
 * Page level heading used by the health record screens.
 */
const HealthSectionHeader = ({ title, description, icon, action }) => (
    <Box
        sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: { xs: 'flex-start', sm: 'center' },
            justifyContent: 'space-between',
            gap: 2,
            mb: 3,
        }}
    >
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start' }}>
            {icon && (
                <Box sx={{ color: 'primary.main', display: 'flex', mt: 0.25 }}>{icon}</Box>
            )}
            <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary' }}>
                    {title}
                </Typography>
                {description && (
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 0.5, maxWidth: 680 }}
                    >
                        {description}
                    </Typography>
                )}
            </Box>
        </Box>
        {action}
    </Box>
);

export default HealthSectionHeader;
