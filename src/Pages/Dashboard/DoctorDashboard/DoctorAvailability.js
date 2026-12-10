/**
 * ============================================================================
 *  Doctor Dashboard — Availability
 * ============================================================================
 *  The doctor manages their own availability here:
 *  - the time zone their working hours refer to,
 *  - the weekdays they work on and the hours of those days,
 *  - the length of one appointment slot,
 *  - the maximum number of appointments per day.
 *
 *  The configuration is read from `GET /doctor/availability` and written with
 *  `PUT /doctor/availability`. Both requests are made by the shared service
 *  layer (`src/services/doctorAvailabilityService.js`), which reuses the
 *  project's Axios instance - so the authentication interceptor and the error
 *  normalisation are applied automatically.
 *
 *  HOW A CLOSED DAY IS SHOWN AND SAVED
 *  -----------------------------------
 *  The backend has NO `closedDays` list. A weekday is closed simply because
 *  there is no `weeklyWorkingHours` entry for it. The form therefore keeps one
 *  entry per ENABLED weekday and sends NO entry for a closed one, which is
 *  exactly the representation the backend expects.
 *
 *  The backend also supports SEVERAL intervals on the same weekday, so a day
 *  may carry more than one working-hours range and all of them are preserved.
 *
 *  NOTHING IS CHANGED SILENTLY
 *  ---------------------------
 *  - The success message appears only after the backend CONFIRMED the update.
 *  - A 409 `appointment/capacity-conflicts` is explained in plain words: the
 *    existing bookings prevent a lower daily capacity.
 *  - A 409 `appointment/availability-conflicts` is explained too: the change
 *    would invalidate bookings that already exist.
 *  - The frontend never cancels, reschedules or otherwise modifies a booked
 *    appointment - the backend refuses such a change and the doctor is told.
 * ============================================================================
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Alert,
    AlertTitle,
    Autocomplete,
    Box,
    Button,
    Chip,
    CircularProgress,
    Container,
    Divider,
    FormControlLabel,
    IconButton,
    MenuItem,
    Paper,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import RefreshIcon from '@mui/icons-material/Refresh';
import SaveIcon from '@mui/icons-material/Save';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import {
    DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY,
    DOCTOR_AVAILABILITY_SLOT_DURATIONS,
    DOCTOR_AVAILABILITY_WEEKDAYS,
    doctorAvailabilitySchema,
} from '../../../validation/schemas';
import {
    describeDoctorAvailabilityError,
    fetchDoctorAvailability,
    updateDoctorAvailability,
} from '../../../services/doctorAvailabilityService';
import { TIME_ZONE_OPTIONS } from './doctorAvailabilityTimeZones';

/**
 * The empty schedule.
 *
 * A stable reference is used, so a schedule that is still empty never changes
 * its identity between renders.
 */
const EMPTY_SCHEDULE = [];

/** The hours a newly enabled weekday starts with. */
const DEFAULT_START = '09:00';
const DEFAULT_END = '17:00';

/**
 * The candidate ranges a newly added working-hours interval starts with.
 *
 * The first free range of the day is used, so a newly added interval does not
 * immediately overlap the intervals that are already there.
 */
const CANDIDATE_INTERVALS = [
    ['09:00', '13:00'],
    ['13:00', '17:00'],
    ['08:00', '12:00'],
    ['17:00', '20:00'],
];

/**
 * True when two clock times describe an overlap.
 *
 * Touching intervals (12:00 is both the end of one and the start of the next)
 * do NOT overlap - exactly like the backend.
 *
 * @param {{start: string, end: string}} first the first interval
 * @param {{start: string, end: string}} second the second interval
 * @returns {boolean} true when the intervals overlap
 */
const overlaps = (first, second) => first.end > second.start && second.end > first.start;

/**
 * Picks the starting hours of an additional interval of a day.
 *
 * @param {Array<{start: string, end: string}>} intervals the intervals the day
 *   already has
 * @returns {{start: string, end: string}} the new interval
 */
const nextInterval = (intervals) => {
    const free = CANDIDATE_INTERVALS.find(
        (candidate) =>
            !intervals.some((interval) =>
                overlaps({ start: candidate[0], end: candidate[1] }, interval)
            )
    );
    const [start, end] = free || CANDIDATE_INTERVALS[CANDIDATE_INTERVALS.length - 1];
    return { start, end };
};

/**
 * Doctor Dashboard — Availability.
 */
const DoctorAvailability = () => {
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [saveError, setSaveError] = useState('');
    const [saved, setSaved] = useState(false);

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const {
        control,
        handleSubmit,
        reset,
        setValue,
        watch,
        formState: { errors, isDirty, isSubmitting },
    } = useForm({
        resolver: zodResolver(doctorAvailabilitySchema),
        mode: 'onBlur',
        defaultValues: {
            timeZone: 'UTC',
            slotDurationMinutes: 60,
            dailyCapacity: 20,
            weeklyWorkingHours: [],
        },
    });

    /**
     * The working-hours intervals of the form.
     *
     * The array IS the backend representation: one entry per working interval,
     * and NO entry at all for a closed weekday.
     */
    const workingHours = watch('weeklyWorkingHours') || EMPTY_SCHEDULE;

    /**
     * Loads the saved availability and fills the form with it.
     */
    const loadAvailability = useCallback(async () => {
        setLoading(true);
        setLoadError('');
        try {
            const result = await fetchDoctorAvailability();
            if (!mountedRef.current) return;
            reset({
                timeZone: result.timeZone,
                slotDurationMinutes: result.slotDurationMinutes,
                dailyCapacity: result.dailyCapacity,
                weeklyWorkingHours: result.weeklyWorkingHours.map((interval) => ({
                    day: interval.day,
                    start: interval.start,
                    end: interval.end,
                })),
            });
        } catch (err) {
            if (!mountedRef.current) return;
            setLoadError(
                describeDoctorAvailabilityError(
                    err,
                    'We could not load your availability settings. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, [reset]);

    useEffect(() => {
        loadAvailability();
    }, [loadAvailability]);

    /**
     * Saves the configuration and reports the outcome.
     */
    const onSubmit = handleSubmit(async (values) => {
        setSaveError('');
        setSaved(false);
        try {
            const result = await updateDoctorAvailability(values);
            if (!mountedRef.current) return;
            reset({
                timeZone: result.timeZone,
                slotDurationMinutes: result.slotDurationMinutes,
                dailyCapacity: result.dailyCapacity,
                weeklyWorkingHours: result.weeklyWorkingHours.map((interval) => ({
                    day: interval.day,
                    start: interval.start,
                    end: interval.end,
                })),
            });
            // The success message appears only after the backend CONFIRMED the
            // change.
            setSaved(true);
        } catch (err) {
            if (!mountedRef.current) return;
            setSaveError(
                describeDoctorAvailabilityError(
                    err,
                    'We could not save your availability settings. Please try again.'
                )
            );
        }
    });

    /** The intervals of every weekday, grouped by the weekday name. */
    const intervalsByDay = useMemo(() => {
        const grouped = {};
        DOCTOR_AVAILABILITY_WEEKDAYS.forEach((day) => {
            grouped[day] = [];
        });
        workingHours.forEach((interval, index) => {
            if (!grouped[interval.day]) return;
            grouped[interval.day].push({ ...interval, index });
        });
        return grouped;
    }, [workingHours]);

    /**
     * Replaces the whole list of working-hours intervals.
     *
     * @param {Array<object>} intervals the new intervals
     */
    const setWorkingHours = (intervals) => {
        setSaved(false);
        setSaveError('');
        setValue('weeklyWorkingHours', intervals, { shouldValidate: true });
    };

    /**
     * Enables or disables a weekday.
     *
     * DISABLING A DAY REMOVES ITS INTERVALS, because the backend represents a
     * closed weekday by the ABSENCE of its entry. Enabling it again starts
     * from the default working hours.
     *
     * @param {string} day the weekday
     * @param {boolean} enabled whether the doctor works on that day
     */
    const toggleDay = (day, enabled) => {
        if (!enabled) {
            setWorkingHours(workingHours.filter((interval) => interval.day !== day));
            return;
        }

        setWorkingHours([...workingHours, { day, start: DEFAULT_START, end: DEFAULT_END }]);
    };

    /**
     * Adds another working-hours interval to an enabled weekday.
     *
     * @param {string} day the weekday
     */
    const addInterval = (day) => {
        const existing = intervalsByDay[day].map((interval) => ({
            start: interval.start,
            end: interval.end,
        }));
        setWorkingHours([...workingHours, { day, ...nextInterval(existing) }]);
    };

    /**
     * Removes one working-hours interval of a weekday.
     *
     * @param {number} index the index of the interval in the form array
     */
    const removeInterval = (index) => {
        setWorkingHours(workingHours.filter((_interval, position) => position !== index));
    };

    /**
     * Changes the start or the end of one working-hours interval.
     *
     * @param {number} index the index of the interval in the form array
     * @param {string} part 'start' or 'end'
     * @param {string} value the new clock time
     */
    const changeInterval = (index, part, value) => {
        setWorkingHours(
            workingHours.map((interval, position) =>
                position === index ? { ...interval, [part]: value } : interval
            )
        );
    };

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <LoadingState label="Loading your availability…" minHeight={280} />
            </Container>
        );
    }

    if (loadError) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <ErrorState
                    message={loadError}
                    onRetry={loadAvailability}
                    retryLabel="Try again"
                />
            </Container>
        );
    }

    /** The validation message of one working-hours field, if there is one. */
    const intervalError = (index, part) => {
        const fieldError = errors.weeklyWorkingHours?.[index]?.[part];
        return fieldError?.message || '';
    };

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ mb: 3 }}>
                <EventAvailableIcon color="primary" sx={{ mt: 0.5 }} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h4" sx={{ fontWeight: 800 }}>
                        Availability
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        The days and hours patients can book an appointment with you.
                    </Typography>
                </Box>
            </Stack>

            {saved && (
                <Alert severity="success" sx={{ mb: 3, borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>
                        Your availability has been saved
                    </AlertTitle>
                    Patients will only be offered the slots that match this schedule.
                </Alert>
            )}

            {saveError && (
                <Alert severity="error" sx={{ mb: 3, borderRadius: 3 }}>
                    <AlertTitle sx={{ fontWeight: 700 }}>
                        Your availability was not saved
                    </AlertTitle>
                    {saveError}
                </Alert>
            )}

            <Paper
                component="form"
                onSubmit={onSubmit}
                noValidate
                aria-label="Doctor availability form"
                sx={{
                    p: { xs: 2.5, sm: 3.5 },
                    mb: 3,
                    borderRadius: 3,
                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Appointment settings
                </Typography>

                <Stack spacing={2.5}>
                    <Controller
                        name="timeZone"
                        control={control}
                        render={({ field }) => (
                            <Autocomplete
                                options={TIME_ZONE_OPTIONS}
                                value={field.value}
                                onChange={(_event, value) => {
                                    setSaved(false);
                                    field.onChange(value || '');
                                }}
                                onBlur={field.onBlur}
                                getOptionLabel={(option) => option}
                                isOptionEqualToValue={(option, value) => option === value}
                                renderInput={(params) => (
                                    <TextField
                                        {...params}
                                        label="Time zone"
                                        size="small"
                                        error={!!errors.timeZone}
                                        helperText={
                                            errors.timeZone?.message
                                            || 'Your working hours are shown in this time zone.'
                                        }
                                    />
                                )}
                            />
                        )}
                    />

                    <Controller
                        name="slotDurationMinutes"
                        control={control}
                        render={({ field }) => (
                            <TextField
                                select
                                fullWidth
                                size="small"
                                label="Appointment slot length"
                                value={field.value}
                                onChange={(event) => {
                                    setSaved(false);
                                    field.onChange(Number(event.target.value));
                                }}
                                onBlur={field.onBlur}
                                error={!!errors.slotDurationMinutes}
                                helperText={
                                    errors.slotDurationMinutes?.message
                                    || 'How long one appointment lasts.'
                                }
                            >
                                {DOCTOR_AVAILABILITY_SLOT_DURATIONS.map((duration) => (
                                    <MenuItem key={duration} value={duration}>
                                        {duration} minutes
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                    />

                    <Controller
                        name="dailyCapacity"
                        control={control}
                        render={({ field }) => (
                            <TextField
                                fullWidth
                                size="small"
                                type="number"
                                label="Daily appointment capacity"
                                value={field.value}
                                onChange={(event) => {
                                    setSaved(false);
                                    field.onChange(event.target.value);
                                }}
                                onBlur={field.onBlur}
                                error={!!errors.dailyCapacity}
                                helperText={
                                    errors.dailyCapacity?.message
                                    || `The maximum number of appointments patients may book on one day (1-${DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY}).`
                                }
                                inputProps={{
                                    min: 1,
                                    max: DOCTOR_AVAILABILITY_MAX_DAILY_CAPACITY,
                                    step: 1,
                                }}
                            />
                        )}
                    />
                </Stack>

                <Divider sx={{ my: 3 }} />

                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Weekly working hours
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                    Switch a day on to work on it. A day you switch off is closed and is not
                    offered to patients at all.
                </Typography>

                <Stack spacing={1.5}>
                    {DOCTOR_AVAILABILITY_WEEKDAYS.map((day) => {
                        const dayIntervals = intervalsByDay[day] || [];
                        const enabled = dayIntervals.length > 0;

                        return (
                            <Paper
                                key={day}
                                variant="outlined"
                                sx={{
                                    p: { xs: 1.5, sm: 2 },
                                    borderRadius: 2,
                                    borderColor: enabled ? 'primary.light' : 'divider',
                                    bgcolor: enabled ? 'rgba(15, 118, 110, 0.04)' : 'transparent',
                                }}
                            >
                                <Stack
                                    direction="row"
                                    spacing={1.5}
                                    alignItems="center"
                                    justifyContent="space-between"
                                    flexWrap="wrap"
                                >
                                    <FormControlLabel
                                        control={
                                            <Switch
                                                checked={enabled}
                                                onChange={(event) =>
                                                    toggleDay(day, event.target.checked)
                                                }
                                                slotProps={{
                                                    // The `role` is repeated because a
                                                    // custom `slotProps.input`
                                                    // REPLACES the default one.
                                                    input: {
                                                        role: 'switch',
                                                        'aria-label': `Work on ${day}`,
                                                    },
                                                }}
                                            />
                                        }
                                        label={day}
                                    />
                                    <Chip
                                        label={enabled ? 'Open' : 'Closed'}
                                        color={enabled ? 'success' : 'default'}
                                        size="small"
                                        variant="outlined"
                                        sx={{ fontWeight: 600 }}
                                    />
                                </Stack>

                                {enabled && (
                                    <Stack spacing={1.5} sx={{ mt: 1.5 }}>
                                        {dayIntervals.map((interval, position) => (
                                            <Stack
                                                key={`${day}-${position}`}
                                                direction={{ xs: 'column', sm: 'row' }}
                                                spacing={1.5}
                                                alignItems="flex-start"
                                            >
                                                <TextField
                                                    type="time"
                                                    size="small"
                                                    label={`${day} start ${position + 1}`}
                                                    value={interval.start}
                                                    onChange={(event) =>
                                                        changeInterval(
                                                            interval.index,
                                                            'start',
                                                            event.target.value
                                                        )
                                                    }
                                                    inputProps={{
                                                        'aria-label': `${day} start ${position + 1}`,
                                                    }}
                                                    InputLabelProps={{ shrink: true }}
                                                    sx={{ flex: 1, minWidth: 150 }}
                                                />
                                                <TextField
                                                    type="time"
                                                    size="small"
                                                    label={`${day} end ${position + 1}`}
                                                    value={interval.end}
                                                    onChange={(event) =>
                                                        changeInterval(
                                                            interval.index,
                                                            'end',
                                                            event.target.value
                                                        )
                                                    }
                                                    inputProps={{
                                                        'aria-label': `${day} end ${position + 1}`,
                                                    }}
                                                    InputLabelProps={{ shrink: true }}
                                                    sx={{ flex: 1, minWidth: 150 }}
                                                />
                                                <IconButton
                                                    aria-label={`Remove ${day} hours ${position + 1}`}
                                                    onClick={() => removeInterval(interval.index)}
                                                    disabled={dayIntervals.length === 1}
                                                    size="small"
                                                    sx={{ mt: { sm: 0.5 } }}
                                                >
                                                    <DeleteOutlineIcon fontSize="small" />
                                                </IconButton>
                                                {(intervalError(interval.index, 'end')
                                                    || intervalError(interval.index, 'start')) && (
                                                    <Typography
                                                        variant="caption"
                                                        color="error"
                                                        sx={{ flexBasis: '100%' }}
                                                    >
                                                        {intervalError(interval.index, 'end')
                                                            || intervalError(interval.index, 'start')}
                                                    </Typography>
                                                )}
                                            </Stack>
                                        ))}

                                        <Box>
                                            <Button
                                                size="small"
                                                startIcon={<AddIcon />}
                                                onClick={() => addInterval(day)}
                                            >
                                                Add another {day} interval
                                            </Button>
                                        </Box>
                                    </Stack>
                                )}
                            </Paper>
                        );
                    })}
                </Stack>

                <Stack
                    direction={{ xs: 'column-reverse', sm: 'row' }}
                    spacing={2}
                    justifyContent="flex-end"
                    sx={{ mt: 4 }}
                >
                    <Button
                        type="button"
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={loadAvailability}
                        disabled={isSubmitting}
                    >
                        Reload saved settings
                    </Button>
                    <Button
                        type="submit"
                        variant="contained"
                        startIcon={
                            isSubmitting ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : (
                                <SaveIcon />
                            )
                        }
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? 'Saving…' : 'Save availability'}
                    </Button>
                </Stack>

                {isDirty && (
                    <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ mt: 2, display: 'block' }}
                    >
                        You have unsaved changes.
                    </Typography>
                )}
            </Paper>
        </Container>
    );
};

export default DoctorAvailability;







