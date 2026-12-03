import React from 'react';
import { Chip } from '@mui/material';

/** Maps the domain status/severity values to the theme's semantic colours. */
const STATUS_COLORS = {
    Active: 'success',
    Resolved: 'default',
    Revoked: 'default',
    Expired: 'default',
    Completed: 'default',
    Pending: 'warning',
    Mild: 'info',
    Moderate: 'warning',
    Severe: 'error',
};

const HealthStatusChip = ({ label, tone, size = 'small', variant = 'filled', sx }) => (
    <Chip
        label={label}
        size={size}
        variant={variant}
        color={tone || STATUS_COLORS[label] || 'default'}
        sx={sx}
    />
);

export default HealthStatusChip;
