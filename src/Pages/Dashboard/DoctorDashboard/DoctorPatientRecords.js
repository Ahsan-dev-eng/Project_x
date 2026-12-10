import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Container,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import DescriptionIcon from '@mui/icons-material/Description';
import DownloadIcon from '@mui/icons-material/Download';
import HealthAndSafetyIcon from '@mui/icons-material/HealthAndSafety';
import LockIcon from '@mui/icons-material/Lock';
import RefreshIcon from '@mui/icons-material/Refresh';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import HealthStatusChip from '../../../components/healthRecords/HealthStatusChip';
import {
    formatRecordBytes,
    formatRecordDate,
    formatRecordDateTime,
} from './doctorDashboardFormatting';
import {
    doctorRecordScopeDetails,
    doctorRecordScopeLabel,
} from './doctorPatientRecordScopes';
import {
    describeDoctorDashboardError,
    downloadDoctorPatientDocument,
    fetchDoctorPatientConsent,
    fetchDoctorPatientRecords,
} from '../../../services/doctorDashboardService';

/**
 * The value of one field of a medical record.
 *
 * @param {object} field the field descriptor
 * @param {*} value the raw value
 * @returns {string} the display value
 */
const displayValue = (field, value) => {
    if (value === null || value === undefined || value === '') return '—';

    if (field.type === 'date') return formatRecordDate(value) || '—';
    if (field.type === 'datetime') return formatRecordDateTime(value) || '—';
    if (field.type === 'bytes') return formatRecordBytes(value) || '—';

    return `${value}${field.suffix || ''}`;
};

/**
 * One labelled field of a medical record.
 */
const RecordField = ({ label, value }) => (
    <Box role="group" aria-label={label} sx={{ minWidth: 0 }}>
        <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
        >
            {label}
        </Typography>
        <Typography
            role="definition"
            variant="body2"
            sx={{ fontWeight: 600, mt: 0.25, wordBreak: 'break-word' }}
        >
            {value}
        </Typography>
    </Box>
);

/**
 * One medical record of the active category.
 *
 * The fields are driven by the scope metadata, so every category shows its
 * OWN fields and nothing else. The internal id is used as the React key and
 * for the document download, but it is never displayed.
 */
const RecordCard = ({ record, scope, onDownload, downloading, downloadDisabled }) => {
    const details = doctorRecordScopeDetails(scope);
    if (!details) return null;

    const title = details.titleField ? record[details.titleField] : '';

    return (
        <Card
            sx={{
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'divider',
                boxShadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
                height: '100%',
            }}
        >
            <CardContent sx={{ p: 2.5 }}>
                {title && (
                    <>
                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                            {title}
                        </Typography>
                        <Divider sx={{ my: 1.5 }} />
                    </>
                )}

                <Grid container spacing={2}>
                    {details.fields.map((field) => (
                        <Grid
                            item
                            xs={12}
                            sm={field.wide ? 12 : 6}
                            md={field.wide ? 12 : 4}
                            key={field.key}
                        >
                            <RecordField
                                label={field.label}
                                value={displayValue(field, record[field.key])}
                            />
                        </Grid>
                    ))}
                </Grid>

                {scope === 'documents' && (
                    <Button
                        variant="outlined"
                        startIcon={<DownloadIcon />}
                        onClick={() => onDownload(record)}
                        disabled={downloadDisabled}
                        sx={{ mt: 2 }}
                    >
                        {downloading ? 'Downloading…' : 'Download'}
                    </Button>
                )}
            </CardContent>
        </Card>
    );
};

/**
 * Doctor Dashboard — Patient Records.
 *
 * A READ-ONLY, CONSENT-AWARE view of the medical records a patient shared
 * with this doctor.
 *
 * The flow is consent first:
 *   1. the consent details of the patient are loaded,
 *   2. only the categories the patient actually granted are offered,
 *   3. a category is fetched ONLY when the doctor selects it.
 *
 * The backend stays the security authority: it re-checks the consent on every
 * request. When a request comes back with a 403, every cached record of the
 * page is dropped, the consent is re-read and the page stops showing records.
 *
 * No medical record ever travels through the router state, and nothing is
 * written to persistent browser storage.
 */
const DoctorPatientRecords = () => {
    const { patientId } = useParams();
    const navigate = useNavigate();

    const [consent, setConsent] = useState(null);
    const [consentLoading, setConsentLoading] = useState(true);
    const [consentError, setConsentError] = useState('');
    const [accessDenied, setAccessDenied] = useState(false);

    const [activeScope, setActiveScope] = useState(null);
    const [records, setRecords] = useState({});
    const [scopeLoading, setScopeLoading] = useState(false);
    const [scopeError, setScopeError] = useState('');

    const [downloading, setDownloading] = useState({});
    const [downloadError, setDownloadError] = useState('');

    /** The patient that is currently displayed. */
    const patientIdRef = useRef(patientId);
    /** False once the page was unmounted. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    /**
     * Loads the consent details of the CURRENT patient.
     *
     * The patient id is read from the ref, so the function never goes stale
     * and a response of a previous patient can never be applied.
     */
    const loadConsent = useCallback(async () => {
        const requestedPatientId = patientIdRef.current;
        setConsentLoading(true);
        setConsentError('');

        try {
            const result = await fetchDoctorPatientConsent(requestedPatientId);
            if (!mountedRef.current || patientIdRef.current !== requestedPatientId) return null;
            setConsent(result);
            setAccessDenied(false);
            return result;
        } catch (err) {
            if (!mountedRef.current || patientIdRef.current !== requestedPatientId) return null;
            setConsent(null);
            if (err?.response?.status === 403) {
                // There is no grant at all, so there is nothing to show.
                setAccessDenied(true);
            } else {
                setConsentError(
                    describeDoctorDashboardError(
                        err,
                        'We could not load the consent details. Please try again.'
                    )
                );
            }
            return null;
        } finally {
            if (mountedRef.current && patientIdRef.current === requestedPatientId) {
                setConsentLoading(false);
            }
        }
    }, []);

    /**
     * Loads ONE category of the CURRENT patient.
     */
    const loadScope = useCallback(async (scope) => {
        const requestedPatientId = patientIdRef.current;
        setActiveScope(scope);
        setScopeLoading(true);
        setScopeError('');

        try {
            const result = await fetchDoctorPatientRecords(requestedPatientId, scope);
            if (!mountedRef.current || patientIdRef.current !== requestedPatientId) return;
            setRecords((current) => ({ ...current, [scope]: result }));
        } catch (err) {
            if (!mountedRef.current || patientIdRef.current !== requestedPatientId) return;
            if (err?.response?.status === 403) {
                // The consent is no longer sufficient. EVERY cached record is
                // dropped, so nothing that was loaded before can stay on screen.
                setRecords({});
                setActiveScope(null);
                setAccessDenied(true);
                loadConsent();
            } else {
                setScopeError(
                    describeDoctorDashboardError(
                        err,
                        'We could not load these records. Please try again.'
                    )
                );
            }
        } finally {
            if (mountedRef.current && patientIdRef.current === requestedPatientId) {
                setScopeLoading(false);
            }
        }
    }, [loadConsent]);

    /**
     * A new patient means a new consent and a new set of records: every trace
     * of the previous patient is cleared before the new one is loaded.
     */
    useEffect(() => {
        patientIdRef.current = patientId;
        setConsent(null);
        setActiveScope(null);
        setRecords({});
        setScopeError('');
        setDownloadError('');
        setDownloading({});
        setAccessDenied(false);
        loadConsent();
    }, [patientId, loadConsent]);

    /** The categories the patient granted, in the order the doctor sees them. */
    const grantedScopes = useMemo(
        () => (consent?.recordScopes || []).filter(Boolean),
        [consent]
    );

    const isConsentActive = consent?.status === 'Active';

    const handleSelectScope = useCallback(
        (scope) => {
            // A category that is already loaded is shown from the cache; the
            // backend is not asked for the same data twice.
            if (Object.prototype.hasOwnProperty.call(records, scope)) {
                setActiveScope(scope);
                setScopeError('');
                return;
            }
            loadScope(scope);
        },
        [records, loadScope]
    );

    const handleRefreshScope = useCallback(() => {
        if (!activeScope) return;
        loadScope(activeScope);
    }, [activeScope, loadScope]);

    const handleDownload = useCallback(
        async (document) => {
            if (!document?._id) return;
            const requestedPatientId = patientIdRef.current;
            setDownloadError('');
            setDownloading((current) => ({ ...current, [document._id]: true }));

            try {
                await downloadDoctorPatientDocument(
                    requestedPatientId,
                    document._id,
                    document.fileName
                );
            } catch (err) {
                if (!mountedRef.current || patientIdRef.current !== requestedPatientId) return;
                if (err?.response?.status === 403) {
                    // The documents scope is no longer granted.
                    setRecords({});
                    setActiveScope(null);
                    setAccessDenied(true);
                    loadConsent();
                } else {
                    setDownloadError(
                        describeDoctorDashboardError(
                            err,
                            'The document could not be downloaded. Please try again.'
                        )
                    );
                }
            } finally {
                if (mountedRef.current && patientIdRef.current === requestedPatientId) {
                    setDownloading((current) => ({ ...current, [document._id]: false }));
                }
            }
        },
        [loadConsent]
    );

    const goBack = useCallback(() => {
        navigate('/doctor/dashboard/patients');
    }, [navigate]);

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Button startIcon={<ArrowBackIcon />} onClick={goBack} sx={{ mb: 2 }}>
                Back to My Patients
            </Button>

            <Stack direction="row" spacing={1.5} alignItems="flex-start" sx={{ mb: 3 }}>
                <HealthAndSafetyIcon color="primary" sx={{ mt: 0.5 }} />
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h4" sx={{ fontWeight: 800 }}>
                        Patient Records
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {consent?.patientName
                            ? `The records ${consent.patientName} shared with you.`
                            : 'The records a patient shared with you.'}
                    </Typography>
                </Box>
            </Stack>

            {consentLoading && <LoadingState label="Loading the consent details…" minHeight={240} />}

            {!consentLoading && consentError && (
                <ErrorState
                    message={consentError}
                    onRetry={loadConsent}
                    retryLabel="Try again"
                />
            )}

            {!consentLoading && !consentError && accessDenied && (
                <EmptyState
                    icon={<LockIcon />}
                    title="Access to these patient records has not been granted"
                    description="The patient has not shared their records with you, or the access was withdrawn. Ask the patient to share their records again from their own health records page."
                    actionLabel="Back to My Patients"
                    onAction={goBack}
                />
            )}

            {!consentLoading && !consentError && consent && !isConsentActive && (
                <EmptyState
                    icon={<LockIcon />}
                    title={
                        consent.status === 'Revoked'
                            ? 'The patient withdrew the access'
                            : 'The access to these records has expired'
                    }
                    description="The consent for these records is no longer active, so no record is shown. The patient can share their records again at any time."
                    actionLabel="Back to My Patients"
                    onAction={goBack}
                />
            )}


            {!consentLoading && !consentError && consent && isConsentActive && (
                <>
                    {/* The consent details. */}
                    <Paper
                        sx={{
                            p: { xs: 2, sm: 2.5 },
                            mb: 3,
                            borderRadius: 3,
                            boxShadow: '0 6px 20px rgba(0, 0, 0, 0.08)',
                            border: '1px solid',
                            borderColor: 'divider',
                        }}
                    >
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={2}
                            justifyContent="space-between"
                            alignItems={{ xs: 'flex-start', sm: 'center' }}
                        >
                            <Box sx={{ minWidth: 0 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    Consent
                                </Typography>
                                <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.25 }}>
                                    {consent.patientName || 'Unnamed patient'}
                                </Typography>
                                <Typography variant="body2" color="text.secondary">
                                    Only the categories below were shared with you. Every record
                                    read is recorded in the access log.
                                </Typography>
                            </Box>
                            <HealthStatusChip label={consent.status} sx={{ fontWeight: 700 }} />
                        </Stack>

                        <Divider sx={{ my: 2 }} />

                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            {grantedScopes.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                    No record category was shared.
                                </Typography>
                            ) : (
                                grantedScopes.map((scope) => (
                                    <Chip
                                        key={scope}
                                        label={doctorRecordScopeLabel(scope)}
                                        size="small"
                                        color="primary"
                                        variant="outlined"
                                        sx={{ fontWeight: 600 }}
                                    />
                                ))
                            )}
                        </Stack>

                        <Stack direction="row" spacing={4} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                            <Box>
                                <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                                >
                                    Granted on
                                </Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {formatRecordDate(consent.grantedAt) || 'Not recorded'}
                                </Typography>
                            </Box>
                            <Box>
                                <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
                                >
                                    Expires on
                                </Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {consent.expiresOn
                                        ? formatRecordDate(consent.expiresOn)
                                        : 'Never'}
                                </Typography>
                            </Box>
                        </Stack>
                    </Paper>


                    {/* The categories. Only the granted ones are offered. */}
                    {grantedScopes.length > 0 && (
                        <>
                            <Stack
                                direction="row"
                                spacing={1}
                                flexWrap="wrap"
                                useFlexGap
                                sx={{ mb: 2 }}
                            >
                                {grantedScopes.map((scope) => (
                                    <Button
                                        key={scope}
                                        variant={
                                            activeScope === scope ? 'contained' : 'outlined'
                                        }
                                        onClick={() => handleSelectScope(scope)}
                                    >
                                        {doctorRecordScopeLabel(scope)}
                                    </Button>
                                ))}
                            </Stack>

                            {activeScope && (
                                <Stack
                                    direction="row"
                                    justifyContent="space-between"
                                    alignItems="center"
                                    sx={{ mb: 1.5 }}
                                >
                                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                                        {doctorRecordScopeLabel(activeScope)}
                                    </Typography>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        startIcon={<RefreshIcon />}
                                        onClick={handleRefreshScope}
                                        disabled={scopeLoading}
                                    >
                                        Refresh
                                    </Button>
                                </Stack>
                            )}

                            {downloadError && (
                                <Box sx={{ mb: 2 }}>
                                    <ErrorState
                                        message={downloadError}
                                        onRetry={loadConsent}
                                        retryLabel="Try again"
                                    />
                                </Box>
                            )}

                            {!activeScope && (
                                <EmptyState
                                    compact
                                    icon={<DescriptionIcon />}
                                    title="Select a record category"
                                    description="Choose one of the shared categories above to load its records."
                                />
                            )}

                            {activeScope && scopeLoading && (
                                <LoadingState
                                    label={`Loading ${doctorRecordScopeLabel(
                                        activeScope
                                    ).toLowerCase()}…`}
                                    minHeight={220}
                                />
                            )}

                            {activeScope && !scopeLoading && scopeError && (
                                <ErrorState
                                    message={scopeError}
                                    onRetry={handleRefreshScope}
                                    retryLabel="Try again"
                                />
                            )}

                            {activeScope &&
                                !scopeLoading &&
                                !scopeError &&
                                records[activeScope] &&
                                records[activeScope].length === 0 && (
                                    <EmptyState
                                        compact
                                        icon={<DescriptionIcon />}
                                        title={
                                            doctorRecordScopeDetails(activeScope)?.emptyTitle ||
                                            'No records'
                                        }
                                        description={
                                            doctorRecordScopeDetails(activeScope)
                                                ?.emptyDescription ||
                                            'There is nothing to show in this category.'
                                        }
                                    />
                                )}


                            {activeScope &&
                                !scopeLoading &&
                                !scopeError &&
                                records[activeScope] &&
                                records[activeScope].length > 0 && (
                                    <Grid container spacing={2.5}>
                                        {records[activeScope].map((record) => (
                                            <Grid item xs={12} md={6} key={record._id}>
                                                <RecordCard
                                                    record={record}
                                                    scope={activeScope}
                                                    onDownload={handleDownload}
                                                    downloading={Boolean(
                                                        downloading[record._id]
                                                    )}
                                                    downloadDisabled={Boolean(
                                                        downloading[record._id]
                                                    )}
                                                />
                                            </Grid>
                                        ))}
                                    </Grid>
                                )}
                        </>
                    )}
                </>
            )}
        </Container>
    );
};

export default DoctorPatientRecords;
