import React from 'react';
import { Chip } from '@mui/material';

/**
 * Small status pill used on doctor cards and appointment slots.
 */
const AvailabilityPill = ({ label, tone = 'default', size = 'small' }) => {
    const colorMap = {
        default: 'primary',
        success: 'success',
        warning: 'warning',
        error: 'error',
        neutral: 'default',
    };

    return (
        <Chip
            label={label}
            size={size}
            color={colorMap[tone] || 'default'}
            variant={tone === 'neutral' ? 'outlined' : 'filled'}
            sx={{ fontWeight: 600 }}
        />
    );
};

export default AvailabilityPill;
