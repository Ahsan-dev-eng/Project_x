/**
 * ============================================================================
 *  Doctor availability — the shared public summary
 * ============================================================================
 *  The public doctor card and the booking page both show the availability of a
 *  doctor, and both have to show the SAME information. The rendering therefore
 *  lives in this one component; the data model comes from
 *  `src/services/doctorAvailabilityView.js`.
 *
 *  WHAT IS SHOWN
 *  -------------
 *  1. The configured weekly schedule — the weekday and its working hours.
 *  2. The legacy weekday list, when the weekly schedule carries nothing.
 *  3. "Not specified", when neither representation carries anything usable.
 *
 *  The time zone and the appointment slot length are shown as a caption, so
 *  the working hours are never read as the bookable slots themselves.
 * ============================================================================
 */
import React from 'react';
import { Box, Chip, Stack, Typography } from '@mui/material';
import {
    DOCTOR_AVAILABILITY_SOURCES,
    formatDayWorkingHours,
    formatSlotDuration,
} from '../../services/doctorAvailabilityView';

/**
 * The availability of ONE doctor.
 *
 * @param {{view: object, heading?: string, dense?: boolean}} props the display
 *   model of the doctor and the optional heading
 */
const DoctorAvailabilitySummary = ({ view, heading = 'Availability', dense = false }) => {
    if (!view || !view.hasAvailability) {
        return (
            <Box>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                    {heading}
                </Typography>
                <Stack
                    direction="row"
                    spacing={0.75}
                    useFlexGap
                    flexWrap="wrap"
                    sx={{ mt: 0.5 }}
                >
                    <Chip label="Not specified" size="small" variant="outlined" />
                </Stack>
            </Box>
        );
    }

    const isWeekly = view.source === DOCTOR_AVAILABILITY_SOURCES.WEEKLY;

    /**
     * The details that describe the schedule without being a slot.
     */
    const details = [
        formatSlotDuration(view.slotDurationMinutes),
        view.timeZone,
    ].filter(Boolean);

    return (
        <Box>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                {heading}
            </Typography>
            <Stack
                direction="row"
                spacing={0.75}
                useFlexGap
                flexWrap="wrap"
                sx={{ mt: 0.5 }}
            >
                {isWeekly
                    ? view.days.map((day) => (
                        <Chip
                            key={day.day}
                            label={`${day.day.slice(0, 3)} ${formatDayWorkingHours(day)}`}
                            size="small"
                            variant="outlined"
                            color="primary"
                            sx={{ fontSize: '0.7rem', height: 24 }}
                        />
                    ))
                    : view.legacyDays.map((day) => (
                        <Chip
                            key={day}
                            label={day.slice(0, 3)}
                            size="small"
                            variant="outlined"
                            color="primary"
                            sx={{ fontSize: '0.7rem', height: 24 }}
                        />
                    ))}
            </Stack>
            {details.length > 0 && (
                <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ mt: 0.5, display: 'block', fontSize: dense ? '0.68rem' : undefined }}
                >
                    {details.join(' · ')}
                </Typography>
            )}
        </Box>
    );
};

export default DoctorAvailabilitySummary;
