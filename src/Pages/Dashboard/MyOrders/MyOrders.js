/**
 * ============================================================================
 *  Patient - My medicine orders
 * ============================================================================
 *  The page reads `GET /orders/:email`, which the backend answers for the
 *  OWNING patient only, so the history of another patient is never
 *  readable.
 *
 *  TWO STATES, TWO LABELS
 *  ----------------------
 *  The backend keeps the FULFILLMENT of an order (`pending`, `confirmed`,
 *  `shipped`, `delivered`, `cancelled`) and its PAYMENT (`pending`, `paid`,
 *  `failed`, `refunded`, `refund_pending`) apart. The page therefore shows
 *  them as two separate chips - a paid order is NOT a shipped order, and a
 *  pending cash-on-delivery order is NOT a cancelled order.
 *
 *  A LEGACY order predates the canonical lifecycle, so it keeps the single
 *  legacy status chip it always had.
 *
 *  THE INVOICE
 *  -----------
 *  The invoice of a medicine order is owned by the backend. The page reads
 *  its metadata through `GET /orders/invoice/:orderId` and streams its PDF
 *  through `GET /orders/invoice/:orderId/download`, both through the
 *  authenticated API client.
 *
 *  - The invoice number and the payment state are the values the BACKEND
 *    reported. They are never formatted or invented here.
 *  - A cash-on-delivery invoice starts out PENDING and only turns into PAID
 *    once an administrator records the collected cash. A Refresh asks the
 *    backend again, so the patient sees the new state.
 *  - Only a COMPLETED invoice exposes the download action.
 *  - A LEGACY order has no invoice, so it is never even asked for one.
 * ============================================================================
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { Navigate, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../../Hooks/useAuth';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    GridLegacy as Grid,
    Card,
    CardContent,
    Chip,
    Stack,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import CreditCard from '@mui/icons-material/CreditCard';
import VisibilityIcon from '@mui/icons-material/Visibility';
import swal from '../../../services/notification';
import AvailabilityPill from '../../../components/ui/AvailabilityPill';
import {
    canCancelOrder,
    cancelOrder,
    describeOrderError,
    fetchOrderDetails,
    fetchOrdersByEmail,
    isCanonicalOrder,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
} from '../../../services/orderService';
import OrderDetailsDialog from '../../../components/orders/OrderDetailsDialog';
import OrderInvoicePanel from '../../../components/orders/OrderInvoicePanel';
import {
    buildOrderInvoiceFileName,
    describeOrderInvoiceError,
    downloadOrderInvoice,
    fetchOrderInvoice,
    isOrderInvoiceDownloadable,
    isOrderInvoiceEligible,
} from '../../../services/orderInvoiceService';

const MyOrders = () => {
    const { user, isLoading: authLoading } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [ordersInfo, setOrdersInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [cancelLoading, setCancelLoading] = useState(null); // Track loading for specific order cancellation
    const cancelInFlightRef = useRef(false);
    const [error, setError] = useState('');
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailOrder, setDetailOrder] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');

    /* ---------------------------------------------------------------------
     *  THE INVOICE OF A MEDICINE ORDER
     *
     *  The invoice is owned by the backend. The page only READS its metadata
     *  and streams its PDF through the authenticated API client.
     *
     *  - The metadata is cached per order, so a re-render never asks the
     *    backend for the very same invoice twice.
     *  - A request that is already in flight is never repeated.
     *  - A Retry deliberately bypasses the cache, so a pending invoice can be
     *    re-read and a cash-on-delivery invoice can turn into PAID once an
     *    administrator records the collected cash.
     *  - ONE failed invoice request never breaks the rest of the order list.
     * ------------------------------------------------------------------ */

    /** The invoice metadata of the orders, keyed by the order id. */
    const [invoiceMetadata, setInvoiceMetadata] = useState({});
    /** The orders whose invoice metadata is being fetched right now. */
    const [invoiceLoading, setInvoiceLoading] = useState({});
    /** The orders whose invoice metadata could not be read. */
    const [invoiceFailed, setInvoiceFailed] = useState({});
    /** The visible download failure of an order, keyed by its id. */
    const [downloadErrors, setDownloadErrors] = useState({});
    /** The order whose invoice is being downloaded right now. */
    const [downloadingId, setDownloadingId] = useState('');

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);
    /** The metadata cache as a REF, so it survives a re-render. */
    const invoiceMetadataRef = useRef({});
    /** The invoice requests that are in flight, keyed by the order id. */
    const invoiceRequestsRef = useRef({});
    /** The order whose invoice is being downloaded right now. */
    const downloadingRef = useRef('');

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    /**
     * Reads the invoice metadata of ONE order from the backend.
     *
     * The metadata is cached per order id, so a repeated load never asks the
     * backend for the very same invoice twice. A Retry bypasses the cache
     * deliberately, which is what lets the patient refresh an invoice that is
     * still `pending` or `generating` - and what lets a cash-on-delivery
     * invoice turn into PAID once an administrator recorded the cash.
     *
     * @param {string} orderId the order id
     * @param {{force?: boolean}} [options] `force` bypasses the cache
     * @returns {Promise<void>} resolves when the metadata was handled
     */
    const fetchInvoiceMetadata = useCallback(async (orderId, options = {}) => {
        if (!orderId) return;

        // A request for this very order is already in flight, so the backend
        // is never asked for the same invoice twice at the same time.
        if (invoiceRequestsRef.current[orderId]) return;

        // The cached metadata is reused, unless the patient asked for a refresh.
        if (!options.force && invoiceMetadataRef.current[orderId]) return;

        invoiceRequestsRef.current[orderId] = true;
        setInvoiceLoading((current) => ({ ...current, [orderId]: true }));
        setInvoiceFailed((current) => {
            if (!current[orderId]) return current;
            const next = { ...current };
            delete next[orderId];
            return next;
        });

        try {
            const metadata = await fetchOrderInvoice(orderId);
            if (!mountedRef.current) return;

            invoiceMetadataRef.current = {
                ...invoiceMetadataRef.current,
                [orderId]: metadata,
            };
            setInvoiceMetadata(invoiceMetadataRef.current);
        } catch (err) {
            if (!mountedRef.current) return;
            console.error(
                'Error fetching the order invoice:',
                err?.response?.data || err.message
            );
            // A missing invoice (a 404) and a failed request are reported the
            // same way: the patient simply cannot see an invoice right now.
            // The ORDER LIST is never affected by a single failed invoice.
            const next = { ...invoiceMetadataRef.current };
            delete next[orderId];
            invoiceMetadataRef.current = next;
            setInvoiceMetadata(invoiceMetadataRef.current);
            setInvoiceFailed((current) => ({ ...current, [orderId]: true }));
        } finally {
            delete invoiceRequestsRef.current[orderId];
            if (mountedRef.current) {
                setInvoiceLoading((current) => {
                    if (!current[orderId]) return current;
                    const next = { ...current };
                    delete next[orderId];
                    return next;
                });
            }
        }
    }, []);

    /**
     * Loads the invoice metadata of every ELIGIBLE order of the list.
     *
     * A LEGACY order predates the canonical lifecycle and has no
     * `paymentMethod`, so it is never asked for an invoice. A canonical order
     * of an unsupported payment method is skipped for the same reason.
     *
     * @param {Array<object>} orders the orders of the list
     * @param {{force?: boolean}} [options] `force` bypasses the cache
     */
    const loadInvoicesForOrders = useCallback((orders = [], options = {}) => {
        (Array.isArray(orders) ? orders : [])
            .filter((order) => isOrderInvoiceEligible(order))
            .forEach((order) => fetchInvoiceMetadata(order._id, options));
    }, [fetchInvoiceMetadata]);

    /**
     * Downloads the generated invoice PDF of ONE order.
     *
     * The PDF is NEVER generated in the browser: the bytes are streamed
     * through the authenticated API and handed to the browser as a temporary
     * object URL, which is revoked as soon as the browser has taken the file.
     *
     * Only a COMPLETED invoice is downloadable, so the action is refused for
     * every other generation state.
     */
    const handleDownloadInvoice = useCallback(async (order) => {
        const orderId = order?._id;
        const metadata = invoiceMetadataRef.current[orderId];

        // Only a COMPLETED invoice can be downloaded.
        if (!metadata || !isOrderInvoiceDownloadable(metadata)) return;

        // A download is already running, so the patient cannot start a second
        // one while the first is still in flight.
        if (downloadingRef.current) return;

        downloadingRef.current = orderId;
        setDownloadingId(orderId);
        setDownloadErrors((current) => {
            if (!current[orderId]) return current;
            const next = { ...current };
            delete next[orderId];
            return next;
        });

        try {
            const blob = await downloadOrderInvoice(orderId);
            if (!blob || typeof blob.size !== 'number' || blob.size === 0) {
                throw new Error('The invoice file was empty.');
            }

            // A JSON or text body is never handed to the browser as a PDF.
            const contentType = String(blob.type || '').toLowerCase();
            if (contentType.includes('json') || contentType.startsWith('text/')) {
                throw new Error('The invoice response was not a PDF.');
            }

            // The invoice number is the number the BACKEND reported. It is
            // never formatted, shortened or invented here.
            const fileName = buildOrderInvoiceFileName(metadata.invoiceNumber, orderId);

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
                'Error downloading the order invoice:',
                err?.response?.data || err.message
            );
            // The failure is VISIBLE. The backend detail is never shown, so no
            // storage detail, no internal key and no raw error can leak.
            if (mountedRef.current) {
                setDownloadErrors((current) => ({
                    ...current,
                    [orderId]:
                        'The invoice could not be downloaded. Please try again in a moment.',
                }));
            }
        } finally {
            downloadingRef.current = '';
            if (mountedRef.current) setDownloadingId('');
        }
    }, []);

    const fetchOrders = useCallback(async () => {
        if (!user?.email) {
            setError('User not authenticated. Please log in.');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const orders = await fetchOrdersByEmail(user.email);
            setOrdersInfo(orders);
            setError('');
            // The invoice of an eligible order is read from the backend. The
            // request is made once per order and is cached, so a re-render
            // never asks for the very same invoice again. The list itself is
            // re-read on every explicit refresh, so the invoices are read
            // again with it - a cash-on-delivery invoice can turn into PAID
            // while the patient is on the page.
            loadInvoicesForOrders(orders, { force: true });
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(
                err.response?.status === 404
                    ? 'No orders found for this user'
                    : describeOrderError(err, 'Failed to load orders')
            );
            setOrdersInfo([]);
        } finally {
            setLoading(false);
        }
    }, [user?.email, loadInvoicesForOrders]);

    useEffect(() => {
        if (!authLoading && user?.email) {
            fetchOrders();
        }
    }, [authLoading, user?.email, fetchOrders]);

    const handleCancelNow = useCallback(
        async (id, order) => {
            if (cancelInFlightRef.current) return;
            if (!canCancelOrder(order)) {
                await swal.fire({
                    title: 'This order cannot be cancelled',
                    text: 'Paid, dispatched, delivered and already-cancelled orders are not eligible.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
                return;
            }

            const canonical = isCanonicalOrder(order);
            const result = await swal.fire({
                title: canonical ? 'Cancel this order?' : 'Delete this legacy order?',
                text: canonical
                    ? 'The backend will cancel this order and release its reserved stock. This cannot be undone.'
                    : 'This legacy order will be permanently deleted.',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonText: canonical ? 'Yes, cancel it' : 'Yes, delete it',
            });

            if (!result?.isConfirmed) return;
            cancelInFlightRef.current = true;
            setCancelLoading(id);
            try {
                await cancelOrder(id);
                await swal.fire({
                    title: canonical ? 'Order cancelled' : 'Order deleted',
                    text: canonical
                        ? 'The backend cancelled the order and released its reserved stock.'
                        : 'The legacy order was deleted.',
                    icon: 'success',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
                // Always refresh from the backend. A canonical order stays in
                // history with a cancelled fulfillment state; a legacy order
                // is removed by the backend.
                await fetchOrders();
            } catch (err) {
                console.error('Error cancelling order:', err);
                await swal.fire({
                    title: 'Order not changed',
                    text: err.response?.status === 404
                        ? 'Order not found'
                        : describeOrderError(err, 'Failed to cancel the order'),
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                });
            } finally {
                cancelInFlightRef.current = false;
                setCancelLoading(null);
            }
        },
        [fetchOrders]
    );

    const loadOrderDetail = useCallback(async (order) => {
        setDetailOpen(true);
        setDetailLoading(true);
        setDetailError('');
        try {
            const result = await fetchOrderDetails(order._id, order);
            setDetailOrder(result);
            return result;
        } catch (err) {
            setDetailError(describeOrderError(err, 'Failed to load the order details.'));
            return null;
        } finally {
            setDetailLoading(false);
        }
    }, []);

    if (authLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>
                    Authenticating...
                </Typography>
            </Box>
        );
    }

    if (!user?.email) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>
                    Loading orders...
                </Typography>
            </Box>
        );
    }

    if (error) {
        return (
            <Container sx={{ my: 8, py: 4, maxWidth: 'sm' }}>
                <Alert
                    severity="error"
                    sx={{ borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', maxWidth: '600px', minHeight: '100px', mx: 'auto' }}
                    role="alert"
                    action={(
                        <Button color="inherit" size="small" onClick={fetchOrders}>
                            Try again
                        </Button>
                    )}
                >
                    {error}
                </Alert>
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={() => navigate('/explore')}
                        sx={{ mr: 2, px: 4, borderRadius: 2 }}
                        aria-label="Explore medicines"
                    >
                        Explore Medicines
                    </Button>
                    <Button
                        variant="contained"
                        color="success"
                        startIcon={<CreditCard />}
                        onClick={() => navigate('/dashboard/makepayment')}
                        sx={{
                            px: 3,
                            borderRadius: 2,
                            '&:hover': {
                                transform: 'scale(1.05)',
                                boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                            },
                            transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                        }}
                        aria-label="Make payment"
                    >
                        Make Payment
                    </Button>
                </Box>
            </Container>
        );
    }

    return (
        <>
            <Container sx={{ my: 8, py: 4, maxWidth: 'lg' }}>
                <Box
                    sx={{
                        p: 4,
                        borderRadius: 3,
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        bgcolor: 'background.paper',
                        mb: 4,
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                        maxWidth: '800px',
                        mx: 'auto',
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            mb: 2,
                            fontWeight: 700,
                            background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textAlign: 'center',
                        }}
                    >
                        Your Orders ({ordersInfo.length})
                    </Typography>
                    <Typography
                        variant="subtitle1"
                        sx={{ color: 'text.secondary', textAlign: 'center', mb: 4 }}
                    >
                        Manage your placed orders below
                    </Typography>
                </Box>
                {ordersInfo.length === 0 ? (
                    <Box
                        sx={{
                            p: 4,
                            borderRadius: 3,
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                            bgcolor: 'background.paper',
                            textAlign: 'center',
                            maxWidth: '800px',
                            mx: 'auto',
                        }}
                    >
                        <Typography variant="h6" color="text.secondary">
                            No orders found.
                        </Typography>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => navigate('/explore')}
                            sx={{ mt: 2, px: 4, borderRadius: 2, mr: 2 }}
                            aria-label="Explore medicines"
                        >
                            Explore Medicines
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            startIcon={<CreditCard />}
                            onClick={() => navigate('/dashboard/makepayment')}
                            sx={{
                                mt: 2,
                                px: 3,
                                borderRadius: 2,
                                '&:hover': {
                                    transform: 'scale(1.05)',
                                    boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                },
                                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                            }}
                            aria-label="Make payment"
                        >
                            Make Payment
                        </Button>
                    </Box>
                ) : (
                    <Grid container spacing={3} sx={{ justifyContent: 'center' }}>
                        {ordersInfo.map((order) => (
                            <Grid item xs={12} sm={6} md={4} key={order._id}>
                                <Card
                                    sx={{
                                        borderRadius: 3,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                                        },
                                        background: 'linear-gradient(135deg, #ffffff, #f9fbfc)',
                                        maxWidth: '400px',
                                        mx: 'auto',
                                    }}
                                    role="region"
                                    aria-label={`Order ${order._id}`}
                                >
                                    <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                            Order for {order.name || 'Unknown User'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Email: {order.email || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Address: {order.address || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Phone: {order.phoneNumber || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2">
                                            {isCanonicalOrder(order) ? (
                                                <>
                                                    <Stack
                                                        direction="row"
                                                        spacing={1}
                                                        sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}
                                                    >
                                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                            Payment:
                                                        </Typography>
                                                        <AvailabilityPill
                                                            label={orderPaymentLabel(order.paymentStatus)}
                                                            tone={orderPaymentTone(order.paymentStatus)}
                                                        />
                                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                                            Fulfillment:
                                                        </Typography>
                                                        <AvailabilityPill
                                                            label={orderFulfillmentLabel(order.fulfillmentStatus)}
                                                            tone={orderFulfillmentTone(order.fulfillmentStatus)}
                                                        />
                                                    </Stack>
                                                    {order.paymentMethod === 'cod'
                                                    && order.paymentStatus === 'pending' && (
                                                        <Typography variant="caption" color="text.secondary" display="block">
                                                            Pay when your medicines are delivered. The payment is
                                                            recorded once the cash is collected.
                                                        </Typography>
                                                    )}
                                                </>
                                            ) : (
                                                <>
                                                    Status:{' '}
                                                    <Chip
                                                        label={order.status || 'Pending'}
                                                        color={
                                                            order.status === 'Paid'
                                                                ? 'primary'
                                                                : order.status === 'Shipped'
                                                                ? 'success'
                                                                : 'warning'
                                                        }
                                                        size="small"
                                                        sx={{ fontWeight: 500 }}
                                                    />
                                                </>
                                            )}
                                        </Typography>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1 }}>
                                            Items:
                                        </Typography>
                                        {order.items?.length > 0 ? (
                                            order.items.map((item, index) => (
                                                <Box key={index} sx={{ pl: 2 }}>
                                                    <Typography variant="body2">
                                                        - {item.medicineName || 'Unknown Medicine'} (Qty: {item.quantity || 0}, Price: ${item.price?.toFixed(2) || '0.00'})
                                                    </Typography>
                                                </Box>
                                            ))
                                        ) : (
                                            <Typography variant="body2" color="text.secondary">
                                                No items found
                                            </Typography>
                                        )}
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 1 }}>
                                            Total Price: ${(
                                                order.total
                                                ?? (order.totalPrice != null ? order.totalPrice.toFixed(2) : '0.00')
                                            )}
                                        </Typography>
                                        {/* The invoice of an eligible order. It is rendered only
                                            for a canonical order of a supported payment method,
                                            so a legacy order never shows a broken or
                                            misleading download action. */}
                                        {isOrderInvoiceEligible(order) && (
                                            <OrderInvoicePanel
                                                orderId={order._id}
                                                invoice={invoiceMetadata[order._id] || null}
                                                loading={Boolean(invoiceLoading[order._id])}
                                                failed={Boolean(invoiceFailed[order._id])}
                                                downloading={downloadingId === order._id}
                                                downloadError={downloadErrors[order._id] || ''}
                                                onRefresh={() => fetchInvoiceMetadata(order._id, { force: true })}
                                                onDownload={() => handleDownloadInvoice(order)}
                                            />
                                        )}
                                        <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                                            <Button
                                                onClick={() => handleCancelNow(order._id, order)}
                                                variant="contained"
                                                color="error"
                                                size="small"
                                                disabled={
                                                    cancelLoading === order._id
                                                    || !canCancelOrder(order)
                                                }
                                                startIcon={<DeleteIcon />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': {
                                                        transform: 'scale(1.05)',
                                                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                                    },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                                aria-label={`Cancel order ${order._id}`}
                                            >
                                                {cancelLoading === order._id ? 'Cancelling...' : 'Cancel Order'}
                                            </Button>
                                            <Button
                                                onClick={() => loadOrderDetail(order)}
                                                variant="outlined"
                                                color="primary"
                                                size="small"
                                                startIcon={<VisibilityIcon />}
                                                aria-label={`View details for order ${order._id}`}
                                            >
                                                View details
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
            <OrderDetailsDialog
                open={detailOpen}
                order={detailOrder}
                loading={detailLoading}
                error={detailError}
                onClose={() => setDetailOpen(false)}
                onRetry={() => loadOrderDetail(detailOrder)}
            />
        </>
    );
};

export default MyOrders;