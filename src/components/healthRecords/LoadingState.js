import React from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';

/**
 * Accessible loading indicator used while a health record request is in flight.
 */
const LoadingState = ({ label = 'Loading your health records…', minHeight = 220 }) => (
    <Box
        role="status"
        aria-live="polite"
        sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            minHeight,
            py: 4,
        }}
    >
        <CircularProgress color="primary" size={40} />
        <Typography variant="body2" color="text.secondary">
            {label}
        </Typography>
    </Box>
);

export default LoadingState;
