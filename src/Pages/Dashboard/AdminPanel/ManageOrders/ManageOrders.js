/**
 * ============================================================================
 *  Admin - medicine order management
 * ============================================================================
 *  The backend keeps the FULFILLMENT of an order and its PAYMENT apart:
 *
 *   - `POST /orders/:id/mark-cod-paid` is the ONLY way a cash-on-delivery
 *     order becomes paid. It changes the payment state and nothing else.
 *   - `PUT /orders/:id` with a `fulfillmentStatus` moves the order through
 *     the fulfillment lifecycle. It can NEVER mark an order as paid.
 *
 *  The Admin therefore sees two separate controls, and the two states are
 *  always shown as two separate chips.
 * ============================================================================
 */
import React, { useEffect, useState, useCallback, useRef } from 'react';
import { styled } from '@mui/material/styles';
import {
    Table,
    TableBody,
    TableCell,
    tableCellClasses,
    TableContainer,
    TableHead,
    TableRow,
    Paper,
    IconButton,
    Container,
    CircularProgress,
    Alert,
    Typography,
    Box,
    Pagination,
    Chip,
    Button,
    MenuItem,
    Select,
    FormControl,
    InputLabel,
    Stack,
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import PaymentsIcon from '@mui/icons-material/Payments';
import VisibilityIcon from '@mui/icons-material/Visibility';
import useAuth from '../../../../Hooks/useAuth';
import MarketplaceFooter from '../../../Shared/Footer/MarketplaceFooter';
import swal from '../../../../services/notification';
import { Navigate } from 'react-router-dom';
import AvailabilityPill from '../../../../components/ui/AvailabilityPill';
import {
    canCancelOrder,
    canMarkCodOrderPaid,
    cancelOrder,
    describeOrderError,
    fetchAdminOrders,
    fetchOrderDetails,
    getOrderFulfillmentActions,
    isCanonicalOrder,
    markCodOrderPaid,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
    updateLegacyOrderStatus,
    updateOrderFulfillment,
} from '../../../../services/orderService';
import OrderDetailsDialog from '../../../../components/orders/OrderDetailsDialog';

const StyledTableCell = styled(TableCell)(({ theme }) => ({
    [`&.${tableCellClasses.head}`]: {
        backgroundColor: theme.palette.primary.dark,
        color: theme.palette.common.white,
        fontWeight: 'bold',
        fontSize: '1rem',
        padding: '12px',
    },
    [`&.${tableCellClasses.body}`]: {
        fontSize: '0.9rem',
        padding: '10px',
    },
}));

const StyledTableRow = styled(TableRow)(({ theme }) => ({
    '&:nth-of-type(odd)': {
        backgroundColor: theme.palette.grey[50],
    },
    '&:hover': {
        backgroundColor: theme.palette.action.hover,
        transition: 'background-color 0.3s ease',
    },
    '&:last-child td, &:last-child th': {
        border: 0,
    },
}));

const ManageOrders = () => {
    const { isLoading, admin } = useAuth();
    const [ordersInfo, setOrdersInfo] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalOrders, setTotalOrders] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [detailOpen, setDetailOpen] = useState(false);
    const [detailOrder, setDetailOrder] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState('');
    const [actionInFlight, setActionInFlight] = useState('');
    const actionInFlightRef = useRef(false);

    const itemsPerPage = 10;

    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            const result = await fetchAdminOrders({ page, limit: itemsPerPage });
            setOrdersInfo(result.orders);
            setTotalOrders(result.total);
            setTotalPages(result.pages);
            setError('');
            return result;
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(describeOrderError(err, 'Failed to load orders. Please try again later.'));
            setOrdersInfo([]);
            setTotalPages(1);
            setTotalOrders(0);
            return null;
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        if (admin) {
            fetchOrders();
        } else {
            setError('Unauthorized: Admin access required');
            setLoading(false);
        }
    }, [fetchOrders, admin]);

    const loadOrderDetail = useCallback(async (orderId, canonicalOrder = null) => {
        setDetailOpen(true);
        setDetailLoading(true);
        setDetailError('');
        try {
            const result = await fetchOrderDetails(orderId, canonicalOrder);
            setDetailOrder(result);
            return result;
        } catch (err) {
            setDetailError(describeOrderError(err, 'Failed to load the order details.'));
            return null;
        } finally {
            setDetailLoading(false);
        }
    }, []);

    const handleDelete = useCallback(async (id, email, order) => {
        if (actionInFlightRef.current) return;
        if (!canCancelOrder(order)) {
            await swal.fire({
                title: 'This order cannot be cancelled',
                text: 'Paid, dispatched, delivered and already-cancelled orders are not eligible.',
                icon: 'error',
                timer: 2500,
                showConfirmButton: false,
                toast: true,
            });
            return;
        }

        const canonical = isCanonicalOrder(order);
        const result = await swal.fire({
            title: canonical ? 'Cancel this order?' : 'Delete this legacy order?',
            text: canonical
                ? `This cancels the order for ${email || 'the user'} and releases its reserved stock on the backend.`
                : `This permanently deletes the legacy order for ${email || 'the user'}.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: canonical ? 'Yes, cancel it' : 'Yes, delete it',
        });

        if (!result?.isConfirmed) return;
        actionInFlightRef.current = true;
        setActionInFlight(`${id}:cancel`);
        try {
            await cancelOrder(id);
            await swal.fire({
                title: canonical ? 'Order cancelled' : 'Order deleted',
                text: canonical
                    ? 'The backend cancelled the order and released its reserved stock.'
                    : 'The legacy order was deleted.',
                icon: 'success',
                timer: 2200,
                showConfirmButton: false,
                toast: true,
            });
            await fetchOrders();
        } catch (err) {
            await swal.fire({
                title: 'Order not changed',
                text: describeOrderError(err, 'Failed to cancel the order.'),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
            });
        } finally {
            actionInFlightRef.current = false;
            setActionInFlight('');
        }
    }, [fetchOrders]);

    const handleUpdate = useCallback(async (id, currentStatus) => {
        if (currentStatus === 'Paid') {
            await swal.fire({
                title: 'This legacy order cannot be updated',
                text: 'Paid orders cannot be changed by the legacy status workflow.',
                icon: 'error',
                timer: 2200,
                showConfirmButton: false,
                toast: true,
            });
            return;
        }
        const newStatus = currentStatus === 'Pending' ? 'Shipped' : 'Pending';
        const confirmed = await swal.fire({
            title: 'Update this legacy order?',
            text: `The legacy order status will change to ${newStatus}.`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonText: 'Yes, update it',
        });
        if (!confirmed?.isConfirmed) return;
        actionInFlightRef.current = true;
        setActionInFlight(`${id}:legacy-status`);
        try {
            const result = await updateLegacyOrderStatus(id, newStatus);
            if (result.modifiedCount < 1) throw new Error('Order not found or status unchanged.');
            await swal.fire({
                title: 'Order updated',
                text: `The legacy order status is now ${newStatus}.`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
            });
            await fetchOrders();
        } catch (err) {
            await swal.fire({
                title: 'Order not updated',
                text: describeOrderError(err, 'Failed to update the legacy order.'),
                icon: 'error',
                timer: 2500,
                showConfirmButton: false,
                toast: true,
            });
        } finally {
            actionInFlightRef.current = false;
            setActionInFlight('');
        }
    }, [fetchOrders]);

    /**
     * Records the cash collection of a cash-on-delivery order.
     *
     * This is the ONLY action that makes such an order paid. The fulfillment
     * state is never touched by it.
     */
    const handleMarkCodPaid = useCallback(async (order) => {
        if (!canMarkCodOrderPaid(order) || actionInFlightRef.current) return;
        const confirmed = await swal.fire({
            title: 'Record the cash payment?',
            text: `Confirm that the amount of order ${order._id} was collected in cash.`,
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, mark as paid',
        });
        if (!confirmed?.isConfirmed) return;

        actionInFlightRef.current = true;
        setActionInFlight(`${order._id}:cod-paid`);
        try {
            const result = await markCodOrderPaid(order._id);
            await swal.fire({
                title: 'Payment recorded!',
                text: `Order ${result.orderId} is now paid. The fulfillment state was not changed.`,
                icon: 'success',
                timer: 2500,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
            await fetchOrders();
            if (detailOrder?._id === result.orderId) {
                await loadOrderDetail(result.orderId, { ...order, ...result });
            }
        } catch (err) {
            console.error('Error marking order paid:', err);
            await swal.fire({
                title: 'Error!',
                text: describeOrderError(err, 'Failed to record the payment.'),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#d33',
            });
        } finally {
            actionInFlightRef.current = false;
            setActionInFlight('');
        }
    }, [detailOrder, fetchOrders, loadOrderDetail]);

    /**
     * Moves a canonical order through the fulfillment lifecycle.
     *
     * The transition is validated by the backend, so an invalid one is
     * refused there and reported here.
     */
    const handleFulfillmentChange = useCallback(async (order, fulfillmentStatus) => {
        const validActions = getOrderFulfillmentActions(order);
        if (!validActions.includes(fulfillmentStatus) || actionInFlightRef.current) return;

        const isCancellation = fulfillmentStatus === 'cancelled';
        const confirmed = await swal.fire({
            title: isCancellation ? 'Cancel this order?' : 'Change the fulfillment status?',
            text: isCancellation
                ? 'This cancels the order and releases its reserved stock on the backend.'
                : `The fulfillment status will change to ${orderFulfillmentLabel(fulfillmentStatus)}. The payment status is not changed.`,
            icon: isCancellation ? 'warning' : 'question',
            showCancelButton: true,
            confirmButtonText: isCancellation ? 'Yes, cancel it' : 'Yes, update it',
        });
        if (!confirmed?.isConfirmed) return;

        actionInFlightRef.current = true;
        setActionInFlight(`${order._id}:fulfillment`);
        try {
            const result = await updateOrderFulfillment(order._id, fulfillmentStatus);
            await swal.fire({
                title: 'Order updated',
                text: `Order ${result.orderId} is now "${orderFulfillmentLabel(result.fulfillmentStatus)}".`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
            });
            await fetchOrders();
            if (detailOrder?._id === result.orderId) {
                await loadOrderDetail(result.orderId, { ...order, ...result });
            }
        } catch (err) {
            console.error('Error updating fulfillment:', err);
            await swal.fire({
                title: 'Order not updated',
                text: describeOrderError(err, 'Failed to update the fulfillment status.'),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
            });
        } finally {
            actionInFlightRef.current = false;
            setActionInFlight('');
        }
    }, [detailOrder, fetchOrders, loadOrderDetail]);

    const handlePageChange = useCallback((event, value) => {
        setPage(value);
    }, []);

    if (isLoading || loading) {
        return (
            <>
               
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                    <CircularProgress color="primary" size={60} />
                </Box>
                <MarketplaceFooter />
            </>
        );
    }

    if (!admin) {
        return <Navigate to="/" />;
    }

    if (error) {
        return (
            <>
               
                <Container sx={{ my: 8, py: 4 }}>
                    <Alert
                        severity="error"
                        sx={{ maxWidth: '600px', mx: 'auto', borderRadius: 2 }}
                        action={(
                            <Button color="inherit" size="small" onClick={fetchOrders}>
                                Try again
                            </Button>
                        )}
                    >
                        {error}
                    </Alert>
                </Container>
                <MarketplaceFooter />
            </>
        );
    }

    return (
        <>
            
            <Container sx={{ my: 8, py: 4, maxWidth: 'xl' }}>
                <Box
                    sx={{
                        p: 4,
                        borderRadius: 3,
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        bgcolor: 'background.paper',
                        mb: 4,
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            mb: 4,
                            fontWeight: 700,
                            background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textAlign: 'center',
                        }}
                    >
                        Manage Orders ({totalOrders})
                    </Typography>
                </Box>
                <TableContainer
                    component={Paper}
                    sx={{
                        borderRadius: 3,
                        overflow: 'hidden',
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                    }}
                >
                    <Table sx={{ minWidth: 700 }} aria-label="orders table">
                        <TableHead>
                            <TableRow>
                                <StyledTableCell align="center">Email</StyledTableCell>
                                <StyledTableCell align="center">Name</StyledTableCell>
                                <StyledTableCell align="center">Medicines</StyledTableCell>
                                <StyledTableCell align="center">Phone Number</StyledTableCell>
                                <StyledTableCell align="center">Address</StyledTableCell>
                                <StyledTableCell align="center">Payment</StyledTableCell>
                                <StyledTableCell align="center">Fulfillment</StyledTableCell>
                                <StyledTableCell align="center">Order date</StyledTableCell>
                                <StyledTableCell align="center">Total Price</StyledTableCell>
                                <StyledTableCell align="center">Actions</StyledTableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {ordersInfo.length === 0 ? (
                                <TableRow>
                                    <StyledTableCell colSpan={10} align="center">
                                        <Typography variant="body1" color="text.secondary">
                                            No orders found
                                        </Typography>
                                    </StyledTableCell>
                                </TableRow>
                            ) : (
                                ordersInfo.map((order) => (
                                    <StyledTableRow key={order._id}>
                                        <StyledTableCell align="center">{order.email || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">{order.name || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">
                                            {order.items?.map((item) => item.medicineName).join(', ') || 'N/A'}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">{order.phoneNumber || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">{order.address || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">
                                            {isCanonicalOrder(order) ? (
                                                <Stack spacing={0.5} alignItems="center">
                                                    <AvailabilityPill
                                                        label={orderPaymentLabel(order.paymentStatus)}
                                                        tone={orderPaymentTone(order.paymentStatus)}
                                                    />
                                                    <Typography variant="caption" color="text.secondary">
                                                        {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Card (Stripe)'}
                                                    </Typography>
                                                </Stack>
                                            ) : (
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
                                            )}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            {isCanonicalOrder(order) ? (
                                                <AvailabilityPill
                                                    label={orderFulfillmentLabel(order.fulfillmentStatus)}
                                                    tone={orderFulfillmentTone(order.fulfillmentStatus)}
                                                />
                                            ) : (
                                                <Typography variant="body2" color="text.secondary">
                                                    —
                                                </Typography>
                                            )}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            {order.orderDate
                                                ? new Date(order.orderDate).toLocaleDateString()
                                                : 'Not recorded'}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            ${order.total ?? (order.totalPrice != null ? order.totalPrice.toFixed(2) : '0.00')}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
                                                {isCanonicalOrder(order) ? (
                                                    <>
                                                        {canMarkCodOrderPaid(order) && (
                                                            <Button
                                                                onClick={() => handleMarkCodPaid(order)}
                                                                variant="contained"
                                                                color="success"
                                                                size="small"
                                                                startIcon={<PaymentsIcon />}
                                                                disabled={Boolean(actionInFlight)}
                                                                aria-label={`Mark order ${order._id} as paid`}
                                                            >
                                                                Mark paid
                                                            </Button>
                                                        )}
                                                        <FormControl size="small" sx={{ minWidth: 150 }}>
                                                            <InputLabel id={`fulfillment-label-${order._id}`}>
                                                                Fulfillment
                                                            </InputLabel>
                                                            <Select
                                                                labelId={`fulfillment-label-${order._id}`}
                                                                label="Change fulfillment"
                                                                value=""
                                                                displayEmpty
                                                                onChange={(event) => handleFulfillmentChange(
                                                                    order,
                                                                    event.target.value
                                                                )}
                                                                disabled={
                                                                    getOrderFulfillmentActions(order).length === 0
                                                                    || Boolean(actionInFlight)
                                                                }
                                                                aria-label={`Fulfillment actions for order ${order._id}`}
                                                            >
                                                                <MenuItem value="" disabled>
                                                                        {getOrderFulfillmentActions(order).length === 0
                                                                        ? 'No actions available'
                                                                        : 'Choose a valid next status'}
                                                                    </MenuItem>
                                                                    {getOrderFulfillmentActions(order)
                                                                    .map((status) => (
                                                                        <MenuItem key={status} value={status}>
                                                                            {orderFulfillmentLabel(status)}
                                                                        </MenuItem>
                                                                    ))}
                                                            </Select>
                                                        </FormControl>
                                                    </>
                                                ) : (
                                                    <IconButton
                                                        onClick={() => handleUpdate(order._id, order.status)}
                                                        aria-label="update status"
                                                        color="primary"
                                                        disabled={order.status === 'Paid'}
                                                        sx={{
                                                            '&:hover': {
                                                                backgroundColor: 'primary.light',
                                                                transform: 'scale(1.2)',
                                                            },
                                                            transition: 'transform 0.3s ease',
                                                        }}
                                                    >
                                                        <LocalShippingIcon />
                                                    </IconButton>
                                                )}
                                                <IconButton
                                                    onClick={() => loadOrderDetail(order._id, order)}
                                                    aria-label={`View details for order ${order._id}`}
                                                    color="primary"
                                                >
                                                    <VisibilityIcon />
                                                </IconButton>
                                                {!isCanonicalOrder(order) && (
                                                    <IconButton
                                                        onClick={() => handleDelete(order._id, order.email, order)}
                                                        aria-label="delete"
                                                        color="error"
                                                        disabled={!canCancelOrder(order) || Boolean(actionInFlight)}
                                                        sx={{
                                                            '&:hover': {
                                                                backgroundColor: 'error.light',
                                                                transform: 'scale(1.2)',
                                                            },
                                                            transition: 'transform 0.3s ease',
                                                        }}
                                                    >
                                                        <DeleteIcon />
                                                    </IconButton>
                                                )}
                                            </Box>
                                        </StyledTableCell>
                                    </StyledTableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </TableContainer>
                <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                    <Pagination
                        count={totalPages}
                        page={page}
                        onChange={handlePageChange}
                        color="primary"
                        size="large"
                        variant="outlined"
                        shape="rounded"
                        sx={{
                            '& .MuiPaginationItem-root': {
                                fontWeight: 500,
                                '&:hover': {
                                    backgroundColor: 'primary.light',
                                },
                                '&.Mui-selected': {
                                    backgroundColor: 'primary.main',
                                    color: 'white',
                                },
                            },
                        }}
                    />
                </Box>
            </Container>
            <OrderDetailsDialog
                open={detailOpen}
                order={detailOrder}
                loading={detailLoading}
                error={detailError}
                onClose={() => setDetailOpen(false)}
                onRetry={() => loadOrderDetail(detailOrder?._id, detailOrder)}
            />
            
        </>
    );
};

export default ManageOrders;