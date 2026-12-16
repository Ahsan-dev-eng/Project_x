/**
 * ============================================================================
 *  Patient - My appointments
 * ============================================================================
 *  The appointment history of the signed-in patient.
 *
 *  The page reads `GET /appointments/:userEmail`, which the backend answers
 *  for the OWNING patient only, so the history of another patient is never
 *  readable.
 *
 *  TWO STATES, TWO LABELS
 *  ----------------------
 *  The backend keeps the LIFECYCLE of an appointment (`Reserved`,
 *  `Confirmed`, `Completed`, `Cancelled`, `Expired`) and its PAYMENT
 *  (`pending`, `paid`, `failed`, `refunded`, `refund_pending`) apart. The
 *  page therefore shows them as two separate chips - a paid appointment is
 *  `Confirmed`, and a `Paid` legacy status is NOT a confirmation.
 *
 *  CANCELLATION
 *  ------------
 *  A canonical appointment is cancelled through
 *  `PUT /appointments/:id/cancel`. The backend releases the reserved
 *  capacity exactly once and REFUSES a paid appointment - a refund has to
 *  be requested separately, so no refund is ever promised here.
 *
 *  THE INVOICE
 *  -----------
 *  An invoice exists ONLY for an appointment whose payment was verified by
 *  the backend. The page therefore asks for the invoice metadata of the PAID
 *  appointments alone and never for a pending, failed, refunded or otherwise
 *  unpaid one.
 *
 *  The backend owns the invoice completely:
 *
 *  - `GET /appointments/invoice/:appointmentId` answers the metadata of the
 *    invoice of ONE appointment. It is guarded by the ownership of the
 *    appointment, so a patient can never read the invoice of another patient.
 *    A missing invoice answers with a 404.
 *  - `GET /appointments/invoice/:appointmentId/download` streams the generated
 *    PDF. Only a COMPLETED invoice is downloadable.
 *
 *  The metadata reports the generation state of the invoice (`pending`,
 *  `generating`, `completed` or `failed`) and the invoice number, which is the
 *  FULL appointment ObjectId hex. The invoice number is therefore NEVER
 *  formatted by the frontend - the number the backend reports is the number
 *  that is shown.
 *
 *  The PDF is NEVER generated in the browser. The bytes are streamed through
 *  the authenticated API and handed to the browser as a temporary object URL,
 *  which is revoked as soon as the browser has taken the file.
 * ============================================================================
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Box,
    Container,
    Typography,
    GridLegacy as Grid,
    Card,
    CardContent,
    Button,
    Alert,
    Stack,
    Divider,
    CircularProgress,
} from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import RefreshIcon from '@mui/icons-material/Refresh';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import useAuth from '../../../Hooks/useAuth';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import {
    appointmentLifecycleLabel,
    appointmentLifecycleTone,
    appointmentPaymentLabel,
    appointmentPaymentTone,
    cancelAppointment,
    describeAppointmentError,
    fetchPatientAppointments,
    formatLocalDateKey,
    isCanonicalAppointment,
} from '../../../services/appointmentService';

/**
 * The visible text of every generation state of an invoice.
 *
 * The states are the ones the backend stores (`pending`, `generating`,
 * `completed` and `failed`). A `completed` invoice has no entry here, because
 * it is shown with its invoice number and the download action instead.
 */
const INVOICE_STATUS_MESSAGES = {
    pending: 'Invoice being prepared',
    generating: 'Invoice being generated',
    failed: 'Invoice generation failed',
};

const MyAppointment = () => {
    const { user, profile, token } = useAuth();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    /** The id of the appointment that is being cancelled right now. */
    const [cancellingId, setCancellingId] = useState('');

    /**
     * The invoice metadata of the appointments, keyed by the appointment id.
     *
     * Only the PAID appointments ever have an entry, so an unpaid appointment
     * can never show an invoice.
     */
    const [invoiceMetadata, setInvoiceMetadata] = useState({});
    /** The appointments whose invoice metadata is being fetched right now. */
    const [invoiceLoading, setInvoiceLoading] = useState({});
    /** The appointments whose invoice metadata could not be read. */
    const [invoiceErrors, setInvoiceErrors] = useState({});
    /** The visible download failure of an appointment, keyed by its id. */
    const [downloadErrors, setDownloadErrors] = useState({});
    /** The id of the appointment whose invoice is being downloaded right now. */
    const [downloadingId, setDownloadingId] = useState('');

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);
    /**
     * The metadata cache as a REF.
     *
     * The ref is the authority of "do we already know this invoice?", so a
     * repeated load can never ask the backend for the very same metadata
     * twice, and a Retry can bypass the cache deliberately.
     */
    const invoiceMetadataRef = useRef({});
    /** The invoice requests that are in flight, keyed by the appointment id. */
    const invoiceRequestsRef = useRef({});
    /** The appointment whose invoice is being downloaded right now. */
    const downloadingRef = useRef('');

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    /**
     * The email the backend knows the patient by.
     *
     * The backend compares the email in the path with ITS OWN stored email,
     * and that stored email is lower-cased and trimmed. The database profile
     * is therefore preferred, and the Firebase address is normalised the
     * same way as a fallback.
     */
    const patientEmail =
        profile?.email || (typeof user?.email === 'string' ? user.email.trim().toLowerCase() : '');

    /**
     * Reads the invoice metadata of ONE appointment from the backend.
     *
     * The metadata is cached per appointment id, so a repeated load never asks
     * the backend for the very same invoice twice. A Retry bypasses the cache
     * deliberately, which is what lets the patient refresh an invoice that is
     * still `pending` or `generating`.
     *
     * @param {string} appointmentId the appointment id
     * @param {{force?: boolean}} [options] `force` bypasses the cache
     * @returns {Promise<void>} resolves when the metadata was handled
     */
    const fetchInvoiceMetadata = useCallback(async (appointmentId, options = {}) => {
        if (!appointmentId) return;

        // A request for this very appointment is already in flight, so the
        // backend is never asked for the same invoice twice at the same time.
        if (invoiceRequestsRef.current[appointmentId]) return;

        // The cached metadata is reused, unless the patient asked for a refresh.
        if (!options.force && invoiceMetadataRef.current[appointmentId]) return;

        invoiceRequestsRef.current[appointmentId] = true;
        setInvoiceLoading((current) => ({ ...current, [appointmentId]: true }));
        setInvoiceErrors((current) => {
            if (!current[appointmentId]) return current;
            const next = { ...current };
            delete next[appointmentId];
            return next;
        });

        try {
            const { data } = await api.get(endpoints.appointmentInvoice(appointmentId));
            if (!mountedRef.current) return;

            // Only the fields the UI reads are kept. The response never carries
            // a storage key, a bucket or a storage URL, and the frontend never
            // invents one either.
            const metadata = {
                invoiceNumber: data?.invoiceNumber || '',
                amountCents: Number.isInteger(data?.amountCents) ? data.amountCents : null,
                total: typeof data?.total === 'string' ? data.total : null,
                currency: data?.currency || '',
                generationStatus: data?.generationStatus || '',
                generatedAt: data?.generatedAt || null,
            };

            invoiceMetadataRef.current = {
                ...invoiceMetadataRef.current,
                [appointmentId]: metadata,
            };
            setInvoiceMetadata(invoiceMetadataRef.current);
        } catch (err) {
            if (!mountedRef.current) return;
            console.error(
                'Error fetching the appointment invoice:',
                err?.response?.data || err.message
            );
            // A missing invoice (a 404) and a failed request are reported the
            // same way: the patient simply cannot see an invoice right now.
            invoiceMetadataRef.current = { ...invoiceMetadataRef.current };
            delete invoiceMetadataRef.current[appointmentId];
            setInvoiceMetadata(invoiceMetadataRef.current);
            setInvoiceErrors((current) => ({ ...current, [appointmentId]: true }));
        } finally {
            delete invoiceRequestsRef.current[appointmentId];
            if (mountedRef.current) {
                setInvoiceLoading((current) => {
                    if (!current[appointmentId]) return current;
                    const next = { ...current };
                    delete next[appointmentId];
                    return next;
                });
            }
        }
    }, []);

    const loadAppointments = useCallback(async () => {
        if (!patientEmail) {
            setLoading(false);
            return;
        }
        try {
            const result = await fetchPatientAppointments(patientEmail);
            setAppointments(result);
            setError('');

            // An invoice exists ONLY for an appointment whose payment was
            // verified by the backend, so the metadata is asked for the PAID
            // appointments alone. The cache keeps a repeated load from asking
            // the backend for the very same invoice a second time.
            const payable = (Array.isArray(result) ? result : []).filter(
                (appointment) => appointment?.paymentStatus === 'paid'
            );
            payable.forEach((appointment) => fetchInvoiceMetadata(appointment._id));
        } catch (err) {
            console.error('Error fetching appointments:', err.response?.data || err.message);
            setAppointments([]);
            setError(describeAppointmentError(err));
        } finally {
            setLoading(false);
        }
    }, [patientEmail, fetchInvoiceMetadata]);

    /**
     * Loads the appointments of the signed-in patient.
     *
     * The page is a ROUTE of the patient dashboard, so it is mounted afresh
     * every time the patient opens it. A patient who returns from the Stripe
     * Checkout therefore always gets the CURRENT appointments from the
     * backend - the page never shows a cached list, and it never derives the
     * payment state of an appointment from the redirect itself.
     *
     * The effect runs ONCE per mount: `loadAppointments` only changes when the
     * patient identity changes, so a re-render can never trigger a second
     * request.
     */
    useEffect(() => {
        setLoading(true);
        loadAppointments();
    }, [loadAppointments, token]);

    /**
     * Cancels an appointment that is still reserved and still unpaid.
     *
     * The backend releases the reserved capacity exactly once and refuses a
     * paid appointment, so the real answer of the backend is shown.
     */
    const handleCancel = async (appointment) => {
        const confirmed = await swal.fire({
            title: 'Cancel this appointment?',
            text: 'The reserved slot will be released for other patients. This cannot be undone.',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Yes, cancel it',
        });

        if (!confirmed?.isConfirmed) return;

        setCancellingId(appointment._id);
        try {
            const result = await cancelAppointment(appointment._id, appointment);
            if (result.cancelled) {
                swal.fire({
                    title: 'Cancelled',
                    text: 'Your appointment has been cancelled and the slot was released.',
                    icon: 'success',
                    timer: 2500,
                    showConfirmButton: false,
                });
            } else {
                swal.fire({
                    title: 'Not cancelled',
                    text: 'The backend did not cancel this appointment. Please try again.',
                    icon: 'warning',
                    timer: 2500,
                    showConfirmButton: false,
                });
            }
            await loadAppointments();
        } catch (err) {
            console.error('Error cancelling appointment:', err.response?.data || err.message);
            swal.fire({
                title: 'Error!',
                text: describeAppointmentError(err),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
            });
        } finally {
            setCancellingId('');
        }
    };

    /**
     * True when the appointment may still be cancelled by the patient.
     *
     * Only a reserved, still unpaid appointment can be cancelled - the
     * backend refuses every other state.
     */
    const canCancel = (appointment) =>
        isCanonicalAppointment(appointment) &&
        appointment.appointmentStatus === 'Reserved' &&
        appointment.paymentStatus === 'pending';

    /**
     * The date of the appointment, as the doctor sees it.
     */
    const appointmentDateLabel = (appointment) => {
        if (appointment.localDateKey) {
            return formatLocalDateKey(appointment.localDateKey);
        }
        return appointment.date ? dayjs(appointment.date).format('D MMM YYYY') : 'N/A';
    };

    /**
     * The amount the backend charged for the appointment.
     */
    const appointmentAmountLabel = (appointment) => {
        if (appointment.total !== null) {
            return `$${appointment.total} ${String(appointment.currency || 'usd').toUpperCase()}`;
        }
        if (typeof appointment.doctorFee === 'number') {
            return `$${appointment.doctorFee.toFixed(2)}`;
        }
        return 'N/A';
    };

    /**
     * The amount the invoice documents, as the patient reads it.
     *
     * The invoice carries its own amount snapshot, so it is read from the
     * invoice metadata and never from the appointment.
     */
    const invoiceAmountLabel = (metadata) => {
        if (!metadata) return '';
        const currency = String(metadata.currency || 'usd').toUpperCase();
        if (Number.isInteger(metadata.amountCents)) {
            return `$${(metadata.amountCents / 100).toFixed(2)} ${currency}`;
        }
        if (typeof metadata.total === 'string' && metadata.total) {
            return `$${metadata.total} ${currency}`;
        }
        return '';
    };

    /**
     * Downloads the generated invoice PDF of ONE appointment.
     *
     * The PDF is NEVER generated in the browser: the bytes are streamed through
     * the authenticated API and handed to the browser as a temporary object
     * URL, which is revoked as soon as the browser has taken the file.
     *
     * Only a COMPLETED invoice is downloadable, so the action is refused for
     * every other generation state.
     */
    const handleDownloadInvoice = useCallback(async (appointment) => {
        const metadata = invoiceMetadataRef.current[appointment._id];

        // Only a COMPLETED invoice can be downloaded.
        if (!metadata || metadata.generationStatus !== 'completed') return;

        // A download is already running, so the patient cannot start a second
        // one while the first is still in flight.
        if (downloadingRef.current) return;

        downloadingRef.current = appointment._id;
        setDownloadingId(appointment._id);
        setDownloadErrors((current) => {
            if (!current[appointment._id]) return current;
            const next = { ...current };
            delete next[appointment._id];
            return next;
        });

        try {
            const response = await api.get(
                endpoints.appointmentInvoiceDownload(appointment._id),
                { responseType: 'blob' }
            );
            const blob = response?.data;
            if (!blob) throw new Error('The invoice file was empty.');

            // The invoice number is the number the BACKEND reported. It is
            // never formatted, shortened or invented here.
            const invoiceNumber = metadata.invoiceNumber || appointment._id;
            const fileName = `MediMart_Invoice_${invoiceNumber}.pdf`;

            const objectUrl = window.URL.createObjectURL(blob);
            try {
                const link = document.createElement('a');
                link.href = objectUrl;
                link.download = fileName;
                link.rel = 'noopener';
                link.style.display = 'none';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            } finally {
                // The object URL is revoked AFTER the browser has taken the
                // file, so the download is never interrupted and the bytes
                // never stay reachable.
                window.setTimeout(() => window.URL.revokeObjectURL(objectUrl), 0);
            }
        } catch (err) {
            console.error(
                'Error downloading the appointment invoice:',
                err?.response?.data || err.message
            );
            // The failure is VISIBLE. The backend detail is never shown, so no
            // storage detail, no internal key and no raw error can leak.
            if (mountedRef.current) {
                setDownloadErrors((current) => ({
                    ...current,
                    [appointment._id]:
                        'The invoice could not be downloaded. Please try again in a moment.',
                }));
            }
        } finally {
            downloadingRef.current = '';
            if (mountedRef.current) setDownloadingId('');
        }
    }, []);

    /**
     * The invoice section of ONE appointment card.
     *
     * An invoice is shown ONLY for an appointment whose payment was verified by
     * the backend. The booking status and the payment status are never read
     * from the invoice, and the invoice is never read from the booking status.
     *
     * @param {object} appointment the appointment
     * @returns {React.ReactNode} the section, or null for an unpaid appointment
     */
    const renderInvoiceSection = (appointment) => {
        // An invoice belongs to a VERIFIED payment and to nothing else.
        if (appointment.paymentStatus !== 'paid') return null;

        const metadata = invoiceMetadata[appointment._id];
        const hasMetadata = Boolean(metadata);
        const hasError = Boolean(invoiceErrors[appointment._id]);
        const isFetching = Boolean(invoiceLoading[appointment._id]);
        const downloadError = downloadErrors[appointment._id];
        const isDownloading = downloadingId === appointment._id;
        const generationStatus = metadata?.generationStatus || '';

        // Before the first answer arrives the section still shows its loading
        // state, so a freshly paid appointment never flashes "unavailable".
        const isLoading = isFetching || (!hasMetadata && !hasError);

        /** A refresh bypasses the cache, so a pending invoice can be re-read. */
        const refresh = () => fetchInvoiceMetadata(appointment._id, { force: true });

        return (
            <Box
                sx={{
                    mb: 2,
                    p: 1.5,
                    borderRadius: 2,
                    bgcolor: '#f7f9fc',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                    <DescriptionOutlinedIcon fontSize="small" color="primary" />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        Invoice
                    </Typography>
                </Stack>

                {isLoading && (
                    <Stack direction="row" spacing={1} alignItems="center">
                        <CircularProgress size={16} />
                        <Typography variant="body2" color="text.secondary">
                            Loading invoice information…
                        </Typography>
                    </Stack>
                )}

                {!isLoading && hasError && (
                    <>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            Invoice unavailable
                        </Typography>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<RefreshIcon />}
                            onClick={refresh}
                            disabled={isFetching}
                        >
                            Retry
                        </Button>
                    </>
                )}

                {!isLoading && !hasError && generationStatus === 'completed' && (
                    <>
                        <Typography variant="body2" sx={{ mb: 0.5, wordBreak: 'break-all' }}>
                            <strong>Invoice number:</strong>{' '}
                            {metadata.invoiceNumber || appointment._id}
                        </Typography>
                        {invoiceAmountLabel(metadata) && (
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                Invoice amount: {invoiceAmountLabel(metadata)}
                            </Typography>
                        )}
                        <Button
                            size="small"
                            variant="contained"
                            color="success"
                            startIcon={
                                isDownloading ? (
                                    <CircularProgress size={16} color="inherit" />
                                ) : (
                                    <DownloadIcon />
                                )
                            }
                            onClick={() => handleDownloadInvoice(appointment)}
                            disabled={isDownloading}
                        >
                            {isDownloading ? 'Downloading…' : 'Download Invoice'}
                        </Button>
                    </>
                )}

                {INVOICE_STATUS_MESSAGES[generationStatus] && (
                    <>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            {INVOICE_STATUS_MESSAGES[generationStatus]}
                        </Typography>
                        <Button
                            size="small"
                            variant="outlined"
                            startIcon={<RefreshIcon />}
                            onClick={refresh}
                            disabled={isFetching}
                        >
                            {generationStatus === 'failed' ? 'Retry' : 'Refresh'}
                        </Button>
                    </>
                )}

                {!isLoading &&
                    !hasError &&
                    hasMetadata &&
                    generationStatus !== 'completed' &&
                    !INVOICE_STATUS_MESSAGES[generationStatus] && (
                        <>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                Invoice unavailable
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshIcon />}
                                onClick={refresh}
                                disabled={isFetching}
                            >
                                Retry
                            </Button>
                        </>
                    )}

                {downloadError && (
                    <Alert severity="error" sx={{ mt: 1.5 }}>
                        {downloadError}
                    </Alert>
                )}
            </Box>
        );
    };

    return (
        <Box sx={{ backgroundColor: '#f5f5f5', py: 6, minHeight: '100vh' }}>
            <Container maxWidth="lg">
                <Typography
                    variant="h4"
                    align="center"
                    sx={{
                        fontWeight: 'bold',
                        mb: 4,
                        color: '#0066cc',
                        textTransform: 'uppercase',
                        letterSpacing: 1.2,
                    }}
                >
                    My Appointments
                </Typography>

                {loading ? (
                    <LoadingState label="Loading your appointments…" minHeight={220} />
                ) : error ? (
                    <ErrorState message={error} onRetry={loadAppointments} retryLabel="Try again" />
                ) : appointments.length === 0 ? (
                    <Alert severity="info" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        No appointments found.
                    </Alert>
                ) : (
                    <Grid container spacing={3}>
                        {appointments.map((appointment) => (
                            <Grid item xs={12} sm={6} md={4} key={appointment._id}>
                                <Card
                                    sx={{
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        borderRadius: 2,
                                        height: '100%',
                                        display: 'flex',
                                        flexDirection: 'column',
                                    }}
                                >
                                    <CardContent sx={{ bgcolor: '#fff', p: 3, flexGrow: 1 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#333' }}>
                                            {appointment.doctorName || 'Unknown Doctor'}
                                        </Typography>

                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Date: {appointmentDateLabel(appointment)}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Time: {appointment.time || 'N/A'}
                                            {appointment.timeZone
                                                ? ` (${appointment.timeZone})`
                                                : ''}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 2 }}>
                                            Fee: {appointmentAmountLabel(appointment)}
                                        </Typography>

                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{ mb: 2, flexWrap: 'wrap', gap: 1 }}
                                        >
                                            {isCanonicalAppointment(appointment) ? (
                                                <>
                                                    <AvailabilityPill
                                                        label={appointmentLifecycleLabel(
                                                            appointment.appointmentStatus
                                                        )}
                                                        tone={appointmentLifecycleTone(
                                                            appointment.appointmentStatus
                                                        )}
                                                    />
                                                    <AvailabilityPill
                                                        label={appointmentPaymentLabel(
                                                            appointment.paymentStatus
                                                        )}
                                                        tone={appointmentPaymentTone(
                                                            appointment.paymentStatus
                                                        )}
                                                    />
                                                </>
                                            ) : (
                                                <AvailabilityPill label={appointment.status} tone="neutral" />
                                            )}
                                        </Stack>

                                        {appointment.paymentStatus === 'pending' && (
                                            <Alert severity="info" sx={{ mb: 2 }}>
                                                The payment has not been confirmed yet, so this appointment is
                                                still reserved.
                                            </Alert>
                                        )}

                                        {/* The invoice of a VERIFIED payment. It is rendered
                                            only for a paid appointment, so it can never
                                            appear next to an unpaid one. */}
                                        {renderInvoiceSection(appointment)}

                                        <Divider sx={{ mb: 2 }} />

                                        <Stack spacing={1}>
                                            {canCancel(appointment) && (
                                                <Button
                                                    variant="outlined"
                                                    color="error"
                                                    size="small"
                                                    onClick={() => handleCancel(appointment)}
                                                    disabled={cancellingId === appointment._id}
                                                >
                                                    {cancellingId === appointment._id
                                                        ? 'Cancelling…'
                                                        : 'Cancel appointment'}
                                                </Button>
                                            )}
                                            {!canCancel(appointment) &&
                                                isCanonicalAppointment(appointment) && (
                                                    <Typography variant="caption" color="text.secondary">
                                                        This appointment can no longer be cancelled online.
                                                    </Typography>
                                                )}
                                        </Stack>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
        </Box>
    );
};

export default MyAppointment;

