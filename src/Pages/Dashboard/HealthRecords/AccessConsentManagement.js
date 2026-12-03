import React, { useCallback, useEffect, useState } from 'react';
import {
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    GridLegacy as Grid,
    IconButton,
    MenuItem,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from '@mui/material';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import AddIcon from '@mui/icons-material/Add';
import BlockIcon from '@mui/icons-material/Block';
import HistoryIcon from '@mui/icons-material/History';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import HealthSectionHeader from '../../../components/healthRecords/HealthSectionHeader';
import RecordsPanel from '../../../components/healthRecords/RecordsPanel';
import RecordFormDialog from '../../../components/healthRecords/RecordFormDialog';
import HealthStatusChip from '../../../components/healthRecords/HealthStatusChip';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import SampleDataBanner from '../../../components/healthRecords/SampleDataBanner';
import { accessGrantSchema, ACCESS_SCOPE_OPTIONS } from '../../../validation/schemas';
import {
    fetchAccessGrants,
    fetchAccessLogs,
    fetchDoctorsForAccess,
    grantRecordAccess,
    revokeRecordAccess,
    describeHealthRecordError,
} from '../../../services/healthRecordsService';

const scopeLabel = (scope) =>
    ACCESS_SCOPE_OPTIONS.find((option) => option.value === scope)?.label || scope;

/**
 * Access and Consent Management — the patient grants an authorised doctor
 * access to selected records, can revoke that access at any time, and can
 * review who has accessed their information.
 */
const AccessConsentManagement = () => {
    const [grants, setGrants] = useState([]);
    const [logs, setLogs] = useState([]);
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [isFixture, setIsFixture] = useState(false);

    const {
        register,
        handleSubmit,
        reset,
        control,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(accessGrantSchema),
        mode: 'onBlur',
        defaultValues: { doctorId: '', recordScopes: [], expiresOn: '' },
    });

    const loadData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [grantsResult, logsResult, doctorsResult] = await Promise.all([
                fetchAccessGrants(),
                fetchAccessLogs(),
                fetchDoctorsForAccess(),
            ]);
            setGrants(Array.isArray(grantsResult.data) ? grantsResult.data : []);
            setLogs(Array.isArray(logsResult.data) ? logsResult.data : []);
            setDoctors(Array.isArray(doctorsResult.data) ? doctorsResult.data : []);
            setIsFixture(grantsResult.fixture);
        } catch (err) {
            setError(describeHealthRecordError(err, 'We could not load your access settings.'));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const openGrantDialog = () => {
        reset({ doctorId: '', recordScopes: [], expiresOn: '' });
        setFormError('');
        setDialogOpen(true);
    };

    const onSubmit = async (values) => {
        setFormError('');
        try {
            const doctor = doctors.find((item) => item.id === values.doctorId);
            const result = await grantRecordAccess({
                doctorId: values.doctorId,
                doctorName: doctor?.name || 'Doctor',
                specialty: doctor?.specialty || 'General Medicine',
                recordScopes: values.recordScopes,
                expiresOn: values.expiresOn || null,
            });

            setIsFixture(result.fixture);
            setDialogOpen(false);
            swal.fire({
                title: result.fixture ? 'Sample access granted' : 'Access granted',
                text: result.fixture
                    ? 'This consent was applied to the sample session only and was not saved to any server.'
                    : `${doctor?.name || 'The doctor'} can now view the records you selected.`,
                icon: 'success',
                toast: true,
                timer: 3600,
            });
            await loadData();
        } catch (err) {
            setFormError(describeHealthRecordError(err, 'We could not grant this access.'));
        }
    };

    const handleRevoke = async (grant) => {
        const confirmed = await swal.fire({
            title: 'Revoke this access?',
            text: `${grant.doctorName || 'This doctor'} will immediately lose access to the records you shared.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'Revoke access',
            cancelButtonText: 'Keep access',
            confirmButtonColor: '#B91C1C',
        });

        if (!confirmed?.isConfirmed) return;

        try {
            const result = await revokeRecordAccess(grant._id);
            setIsFixture(result.fixture);
            swal.fire({
                title: 'Access revoked',
                text: result.fixture
                    ? 'The sample consent was revoked in this session only.'
                    : `${grant.doctorName || 'The doctor'} can no longer view your records.`,
                icon: 'success',
                toast: true,
                timer: 3200,
            });
            await loadData();
        } catch (err) {
            swal.fire({
                title: 'Could not revoke access',
                text: describeHealthRecordError(err, 'Please try again.'),
                icon: 'error',
            });
        }
    };

    return (
        <Box>
            <HealthSectionHeader
                title="Access and Consent"
                description="Decide which doctors can view your health records, revoke access whenever you want, and review who has looked at your information."
                icon={<LockPersonIcon color="primary" />}
                action={
                    <Button variant="contained" startIcon={<AddIcon />} onClick={openGrantDialog}>
                        Grant access
                    </Button>
                }
            />

            {isFixture && <SampleDataBanner />}

            {loading && <LoadingState label="Loading your access settings…" />}

            {!loading && error && <ErrorState message={error} onRetry={loadData} />}

            {!loading && !error && (
                <>
                    <RecordsPanel
                        title="Doctors with access"
                        subtitle="Only the record types you selected are shared."
                        icon={<LockPersonIcon />}
                        count={grants.length}
                        countLabel="grants"
                        sx={{ mb: 3 }}
                    >
                        {grants.length === 0 ? (
                            <EmptyState
                                icon={<LockPersonIcon />}
                                title="No doctors have access"
                                description="You have not shared any of your records. Grant access to a doctor when you want them to review your health information."
                                actionLabel="Grant access to a doctor"
                                onAction={openGrantDialog}
                                compact
                            />
                        ) : (
                            <TableContainer sx={{ overflowX: 'auto' }}>
                                <Table size="small" sx={{ minWidth: 720 }}>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Doctor</TableCell>
                                            <TableCell>Specialty</TableCell>
                                            <TableCell>Records shared</TableCell>
                                            <TableCell>Granted</TableCell>
                                            <TableCell>Expires</TableCell>
                                            <TableCell>Status</TableCell>
                                            <TableCell align="right">Action</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {grants.map((grant) => (
                                            <TableRow key={grant._id} hover>
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                        {grant.doctorName || 'Unnamed doctor'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {grant.specialty || 'General Medicine'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                                                        {(grant.recordScopes || []).map((scope) => (
                                                            <HealthStatusChip
                                                                key={scope}
                                                                label={scopeLabel(scope)}
                                                                variant="outlined"
                                                                tone="neutral"
                                                            />
                                                        ))}
                                                    </Box>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {grant.grantedAt
                                                            ? dayjs(grant.grantedAt).format('D MMM YYYY')
                                                            : '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {grant.expiresOn
                                                            ? dayjs(grant.expiresOn).format('D MMM YYYY')
                                                            : 'No expiry'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <HealthStatusChip label={grant.status} />
                                                </TableCell>
                                                <TableCell align="right">
                                                    {grant.status === 'Active' && (
                                                        <Tooltip title="Revoke access">
                                                            <IconButton
                                                                size="small"
                                                                color="error"
                                                                aria-label={`Revoke access for ${grant.doctorName}`}
                                                                onClick={() => handleRevoke(grant)}
                                                            >
                                                                <BlockIcon fontSize="small" />
                                                            </IconButton>
                                                        </Tooltip>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </RecordsPanel>

                    <RecordsPanel
                        title="Access history"
                        subtitle="A log of who has viewed or changed access to your records."
                        icon={<HistoryIcon />}
                        count={logs.length}
                        countLabel="events"
                    >
                        {logs.length === 0 ? (
                            <EmptyState
                                icon={<HistoryIcon />}
                                title="No access events yet"
                                description="Once a doctor views a record you shared, the event will be listed here."
                                compact
                            />
                        ) : (
                            <TableContainer sx={{ overflowX: 'auto' }}>
                                <Table size="small" sx={{ minWidth: 620 }}>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell>Actor</TableCell>
                                            <TableCell>Role</TableCell>
                                            <TableCell>Action</TableCell>
                                            <TableCell>Record</TableCell>
                                            <TableCell>When</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {logs.map((log) => (
                                            <TableRow key={log._id} hover>
                                                <TableCell>
                                                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                                                        {log.actor || 'Unknown'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {log.actorRole || '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {log.action || '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {log.resource || '-'}
                                                    </Typography>
                                                </TableCell>
                                                <TableCell>
                                                    <Typography variant="body2">
                                                        {log.occurredAt
                                                            ? dayjs(log.occurredAt).format('D MMM YYYY, HH:mm')
                                                            : '-'}
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </RecordsPanel>
                </>
            )}

            <RecordFormDialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
                title="Grant a doctor access"
                description="Choose the doctor and exactly which records they may view. You can revoke this at any time."
                submitLabel="Grant access"
                onSubmit={handleSubmit(onSubmit)}
                isSubmitting={isSubmitting}
                error={formError}
            >
                <Grid container spacing={2}>
                    <Grid item xs={12}>
                        <Controller
                            name="doctorId"
                            control={control}
                            render={({ field }) => (
                                <TextField
                                    fullWidth
                                    select
                                    label="Doctor"
                                    size="small"
                                    {...field}
                                    error={!!errors.doctorId}
                                    helperText={errors.doctorId?.message}
                                    required
                                >
                                    {doctors.length === 0 && (
                                        <MenuItem value="" disabled>
                                            No doctors available
                                        </MenuItem>
                                    )}
                                    {doctors.map((doctor) => (
                                        <MenuItem key={doctor.id} value={doctor.id}>
                                            {doctor.name} — {doctor.specialty}
                                        </MenuItem>
                                    ))}
                                </TextField>
                            )}
                        />
                    </Grid>

                    <Grid item xs={12}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.5 }}>
                            Records to share
                        </Typography>
                        <Controller
                            name="recordScopes"
                            control={control}
                            render={({ field }) => (
                                <Box
                                    sx={{
                                        display: 'grid',
                                        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                                        border: '1px solid',
                                        borderColor: errors.recordScopes ? 'error.main' : 'divider',
                                        borderRadius: 2.5,
                                        p: 1,
                                    }}
                                >
                                    {ACCESS_SCOPE_OPTIONS.map((option) => (
                                        <FormControlLabel
                                            key={option.value}
                                            control={
                                                <Checkbox
                                                    size="small"
                                                    checked={field.value?.includes(option.value) || false}
                                                    onChange={(event) => {
                                                        const current = field.value || [];
                                                        field.onChange(
                                                            event.target.checked
                                                                ? [...current, option.value]
                                                                : current.filter(
                                                                      (item) => item !== option.value
                                                                  )
                                                        );
                                                    }}
                                                />
                                            }
                                            label={option.label}
                                        />
                                    ))}
                                </Box>
                            )}
                        />
                        {errors.recordScopes && (
                            <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
                                {errors.recordScopes.message}
                            </Typography>
                        )}
                    </Grid>

                    <Grid item xs={12}>
                        <TextField
                            fullWidth
                            label="Access expires on (optional)"
                            type="date"
                            size="small"
                            InputLabelProps={{ shrink: true }}
                            {...register('expiresOn')}
                            error={!!errors.expiresOn}
                            helperText={errors.expiresOn?.message || 'Leave blank for open-ended access.'}
                        />
                    </Grid>
                </Grid>
            </RecordFormDialog>
        </Box>
    );
};

export default AccessConsentManagement;


