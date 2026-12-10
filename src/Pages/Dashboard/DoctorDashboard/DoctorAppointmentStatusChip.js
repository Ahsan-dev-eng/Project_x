import React from 'react';
import { Chip } from '@mui/material';
import { appointmentStatusTone, APPOINTMENT_STATUS_HINTS } from './doctorDashboardFormatting';

/**
 * The status chip of an appointment.
 *
 * The backend only writes `Pending` and `Paid`. `Paid` is the PAYMENT state,
 * so the chip explains that in its tooltip instead of presenting it as a
 * confirmation. There is deliberately NO action button here: the doctor
 * appointment endpoints are read only.
 */
const DoctorAppointmentStatusChip = ({ status }) => {
    const label = status || 'Unknown';
    const hint = APPOINTMENT_STATUS_HINTS[status] || '';

    return (
        <Chip
            label={label}
            color={appointmentStatusTone(status)}
            size="small"
            title={hint}
            sx={{ fontWeight: 600 }}
        />
    );
};

export default DoctorAppointmentStatusChip;
