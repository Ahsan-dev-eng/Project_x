/**
 * ============================================================================
 *  Shared order invoice panel
 * ============================================================================
 *  The invoice section of ONE medicine order.
 *
 *  The page that owns the card loads the invoice through the order invoice
 *  service and passes the resulting state here. This component NEVER calls
 *  the API - it only presents what the backend reported.
 *
 *  THE BACKEND IS THE AUTHORITY
 *  ----------------------------
 *  - The invoice number is the number the BACKEND reported. It is never
 *    formatted, shortened or invented here.
 *  - The payment state is the state the BACKEND reported. A cash-on-delivery
 *    invoice therefore shows PENDING until an administrator records the
 *    collected cash, and it shows PAID only after the backend says so.
 *  - The download action exists only for a COMPLETED invoice, so a pending,
 *    generating or failed invoice never exposes a usable download.
 * ============================================================================
 */
import React from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    Stack,
    Typography,
} from '@mui/material';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import DownloadIcon from '@mui/icons-material/Download';
import RefreshIcon from '@mui/icons-material/Refresh';
import AvailabilityPill from '../ui/AvailabilityPill';
import {
    ORDER_INVOICE_GENERATION_LABELS,
    isOrderInvoiceDownloadable,
    orderInvoiceAmountLabel,
    orderInvoicePaymentLabel,
    orderInvoicePaymentTone,
} from '../../services/orderInvoiceService';

/**
 * The invoice section of ONE order card.
 *
 * @param {object} props the invoice state of the order
 * @param {object} props.invoice the normalised invoice metadata
 * @param {boolean} props.loading a metadata request is in flight
 * @param {boolean} props.failed the metadata request failed
 * @param {boolean} props.downloading the PDF download is in flight
 * @param {string} props.downloadError the visible download failure
 * @param {Function} props.onRefresh asks the backend for the invoice again
 * @param {Function} props.onDownload downloads the generated PDF
 * @returns {React.ReactNode} the section
 */
const OrderInvoicePanel = ({
    orderId = '',
    invoice = null,
    loading = false,
    failed = false,
    downloading = false,
    downloadError = '',
    onRefresh,
    onDownload,
}) => {
    const generationStatus = invoice?.generationStatus || '';
    const isDownloadable = isOrderInvoiceDownloadable(invoice);
    const amountLabel = orderInvoiceAmountLabel(invoice);
    const paymentLabel = invoice ? orderInvoicePaymentLabel(invoice) : '';

    // Before the first answer arrives the panel shows its loading state, so a
    // freshly paid order never flashes "unavailable".
    const isLoading = loading || (!invoice && !failed);
    const statusMessage = ORDER_INVOICE_GENERATION_LABELS[generationStatus] || '';

    return (
        <Box
            role="region"
            aria-label={`Invoice for order ${orderId}`}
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

            {!isLoading && failed && (
                <>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        Invoice unavailable
                    </Typography>
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<RefreshIcon />}
                        onClick={onRefresh}
                        disabled={loading}
                        aria-label="Retry loading invoice"
                    >
                        Retry
                    </Button>
                </>
            )}

            {!isLoading && !failed && invoice && (
                <>
                    {invoice.invoiceNumber && (
                        <Typography variant="body2" sx={{ mb: 0.5, wordBreak: 'break-all' }}>
                            <strong>Invoice number:</strong> {invoice.invoiceNumber}
                        </Typography>
                    )}
                    {amountLabel && (
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                            Invoice amount: {amountLabel}
                        </Typography>
                    )}
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{ mb: 1, flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                    >
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            Invoice payment:
                        </Typography>
                        <AvailabilityPill
                            label={paymentLabel}
                            tone={orderInvoicePaymentTone(invoice)}
                        />
                    </Stack>

                    {isDownloadable && (
                        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                            <Button
                                size="small"
                                variant="contained"
                                color="success"
                                startIcon={
                                    downloading ? (
                                        <CircularProgress size={16} color="inherit" />
                                    ) : (
                                        <DownloadIcon />
                                    )
                                }
                                onClick={onDownload}
                                disabled={downloading}
                                aria-label="Download invoice PDF"
                            >
                                {downloading ? 'Downloading…' : 'Download Invoice'}
                            </Button>
                            {/* A COMPLETED invoice can still be PENDING - a
                                cash-on-delivery invoice is only PAID once an
                                administrator records the collected cash. The
                                refresh lets the patient see that new state. */}
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshIcon />}
                                onClick={onRefresh}
                                disabled={loading}
                                aria-label="Refresh invoice status"
                            >
                                Refresh
                            </Button>
                        </Stack>
                    )}

                    {!isDownloadable && statusMessage && (
                        <>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                {statusMessage}
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshIcon />}
                                onClick={onRefresh}
                                disabled={loading}
                                aria-label="Refresh invoice status"
                            >
                                {generationStatus === 'failed' ? 'Retry' : 'Refresh'}
                            </Button>
                        </>
                    )}

                    {!isDownloadable && !statusMessage && (
                        <>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                                Invoice unavailable
                            </Typography>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshIcon />}
                                onClick={onRefresh}
                                disabled={loading}
                                aria-label="Refresh invoice status"
                            >
                                Refresh
                            </Button>
                        </>
                    )}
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

export default OrderInvoicePanel;

