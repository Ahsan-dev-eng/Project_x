import React from 'react';
import { Box, Card, Typography } from '@mui/material';

const TONES = {
    primary: { background: 'rgba(15, 118, 110, 0.08)', color: 'primary.main' },
    info: { background: 'rgba(2, 132, 199, 0.08)', color: 'info.main' },
    success: { background: 'rgba(5, 150, 105, 0.10)', color: 'success.main' },
    warning: { background: 'rgba(217, 119, 6, 0.10)', color: 'warning.main' },
    error: { background: 'rgba(185, 28, 28, 0.08)', color: 'error.main' },
    neutral: { background: 'rgba(100, 116, 139, 0.10)', color: 'text.secondary' },
};

/**
 * Small statistic card used on the Health Records overview.
 */
const HealthRecordCard = ({ icon, label, value, caption, tone = 'primary' }) => {
    const palette = TONES[tone] || TONES.primary;

    return (
        <Card
            sx={{
                p: 2.5,
                borderRadius: 4,
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                gap: 1.25,
            }}
        >
            <Box
                sx={{
                    width: 44,
                    height: 44,
                    borderRadius: 2.5,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    bgcolor: palette.background,
                    color: palette.color,
                }}
            >
                {icon}
            </Box>
            <Box>
                <Typography variant="h4" sx={{ fontWeight: 800, color: 'text.primary', lineHeight: 1.1 }}>
                    {value}
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary', mt: 0.5 }}>
                    {label}
                </Typography>
            </Box>
            {caption && (
                <Typography variant="caption" color="text.secondary">
                    {caption}
                </Typography>
            )}
        </Card>
    );
};

export default HealthRecordCard;
