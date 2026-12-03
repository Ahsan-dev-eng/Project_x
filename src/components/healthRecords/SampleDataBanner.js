import React from 'react';
import { Alert, AlertTitle } from '@mui/material';
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined';

/**
 * Persistent notice shown while the module is running on the temporary
 * development fixtures, so sample data is never mistaken for a real patient
 * record.
 */
const SampleDataBanner = ({
    message = 'You are viewing example records, not your real medical history. Changes made here are kept only in this browser session and are not saved to any server.',
}) => (
    <Alert
        severity="warning"
        icon={<ScienceOutlinedIcon />}
        sx={{ mb: 3, borderRadius: 3, alignItems: 'flex-start' }}
    >
        <AlertTitle sx={{ fontWeight: 700 }}>Sample data — not your medical record</AlertTitle>
        {message}
    </Alert>
);

export default SampleDataBanner;
