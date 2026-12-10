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
import React, { useEffect, useState, useCallback } from 'react';
import { styled } from '@mui/material/styles';
import api from '../../../../services/api';
import endpoints from '../../../../services/endpoints';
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
import useAuth from '../../../../Hooks/useAuth';
import Footer from '../../../Shared/Footer/Footer';
import swal from '../../../../services/notification';
import { Navigate } from 'react-router-dom';
import AvailabilityPill from '../../../../components/ui/AvailabilityPill';
import {
    describeOrderError,
    isCanonicalOrder,
    markCodOrderPaid,
    orderFulfillmentLabel,
    orderFulfillmentTone,
    orderPaymentLabel,
    orderPaymentTone,
    updateOrderFulfillment,
} from '../../../../services/orderService';

/**
 * The fulfillment states an administrator may set.
 *
 * They mirror the backend's `FULFILLMENT_TRANSITIONS` map: `pending` moves
 * to `confirmed` or `cancelled`, `confirmed` to `shipped` or `cancelled`,
 * `shipped` to `delivered`, and a delivered or cancelled order is final.
 */
const FULFILLMENT_TRANSITIONS = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['shipped', 'cancelled'],
    shipped: ['delivered'],
    delivered: [],
    cancelled: [],
};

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

    const itemsPerPage = 10;

    const fetchOrders = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get(endpoints.orders, {
                params: { page, limit: itemsPerPage },
            });
            console.log('API Response:', response.data);
            setOrdersInfo(response.data.orders || []);
            setTotalOrders(response.data.total || 0);
            setTotalPages(response.data.pages || 1);
            setError('');
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(err.response?.data?.error || 'Failed to load orders. Please try again later.');
            setOrdersInfo([]);
            setTotalPages(1);
            setTotalOrders(0);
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

    const handleDelete = useCallback(async (id, email, order) => {
        // A canonical order is soft-cancelled by the backend: it stays in the
        // history with the `cancelled` fulfillment state and its stock
        // reservation is released. A legacy order is really deleted.
        const canonical = isCanonicalOrder(order);
        const result = await swal.fire({
            title: 'Are you sure?',
            text: canonical
                ? `This will cancel the order for ${email || 'the user'} and release the reserved stock.`
                : `This will permanently delete the order for ${email || 'the user'}!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: canonical ? 'Yes, cancel it' : 'Yes, delete it!',
            background: '#f0fff4',
            iconColor: '#d33',
        });

        if (result.isConfirmed) {
            try {
                const response = await api.delete(endpoints.orderById(id));
                console.log('Delete Response:', response.data);
                if (response.data.deletedCount > 0 || response.data.message) {
                    await swal.fire({
                        title: canonical ? 'Cancelled!' : 'Deleted!',
                        text: canonical
                            ? 'The order was cancelled and the reserved stock was released.'
                            : 'The order has been deleted.',
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    fetchOrders();
                } else {
                    await swal.fire({
                        title: 'Error!',
                        text: 'Order not found.',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                    });
                }
            } catch (err) {
                console.error('Error deleting order:', err);
                await swal.fire({
                    title: 'Error!',
                    text: describeOrderError(err, 'Failed to delete order.'),
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        }
    }, [fetchOrders]);

    const handleUpdate = useCallback(async (id, email, currentStatus) => {
        if (currentStatus === 'Paid') {
            await swal.fire({
                title: 'Error!',
                text: 'Cannot update a Paid order.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
            return;
        }
        const newStatus = currentStatus === 'Pending' ? 'Shipped' : 'Pending';
        try {
            const response = await api.put(endpoints.orderById(id), { status: newStatus });
            console.log('Update Response:', response.data);
            if (response.data.modifiedCount > 0) {
                await swal.fire({
                    title: 'Updated!',
                    text: `Order status updated to ${newStatus}.`,
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#2e7d32',
                });
                fetchOrders();
            } else {
                await swal.fire({
                    title: 'Error!',
                    text: 'Order not found or status unchanged.',
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        } catch (err) {
            console.error('Error updating order:', err);
            await swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || 'Failed to update order.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
        }
    }, [fetchOrders]);

    /**
     * Records the cash collection of a cash-on-delivery order.
     *
     * This is the ONLY action that makes such an order paid. The fulfillment
     * state is never touched by it.
     */
    const handleMarkCodPaid = useCallback(async (order) => {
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
            fetchOrders();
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
        }
    }, [fetchOrders]);

    /**
     * Moves a canonical order through the fulfillment lifecycle.
     *
     * The transition is validated by the backend, so an invalid one is
     * refused there and reported here.
     */
    const handleFulfillmentChange = useCallback(async (order, fulfillmentStatus) => {
        try {
            const result = await updateOrderFulfillment(order._id, fulfillmentStatus);
            await swal.fire({
                title: 'Updated!',
                text: `Order ${result.orderId} is now "${orderFulfillmentLabel(result.fulfillmentStatus)}".`,
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
            fetchOrders();
        } catch (err) {
            console.error('Error updating fulfillment:', err);
            await swal.fire({
                title: 'Error!',
                text: describeOrderError(err, 'Failed to update the fulfillment status.'),
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#d33',
            });
        }
    }, [fetchOrders]);

    const handlePageChange = useCallback((event, value) => {
        setPage(value);
    }, []);

    if (isLoading || loading) {
        return (
            <>
               
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                    <CircularProgress color="primary" size={60} />
                </Box>
                <Footer />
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
                    <Alert severity="error" sx={{ maxWidth: '600px', mx: 'auto', borderRadius: 2 }}>
                        {error}
                    </Alert>
                </Container>
                <Footer />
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
                                <StyledTableCell align="center">Total Price</StyledTableCell>
                                <StyledTableCell align="center">Actions</StyledTableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {ordersInfo.length === 0 ? (
                                <TableRow>
                                    <StyledTableCell colSpan={9} align="center">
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
                                            ${order.total_price?.toFixed(2) || '0.00'}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap' }}>
                                                {isCanonicalOrder(order) ? (
                                                    <>
                                                        {order.paymentMethod === 'cod'
                                                        && order.paymentStatus === 'pending' && (
                                                            <Button
                                                                onClick={() => handleMarkCodPaid(order)}
                                                                variant="contained"
                                                                color="success"
                                                                size="small"
                                                                startIcon={<PaymentsIcon />}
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
                                                                label="Fulfillment"
                                                                value={order.fulfillmentStatus || 'pending'}
                                                                onChange={(event) => handleFulfillmentChange(
                                                                    order,
                                                                    event.target.value
                                                                )}
                                                                disabled={
                                                                    (FULFILLMENT_TRANSITIONS[order.fulfillmentStatus || 'pending'] || [])
                                                                        .length === 0
                                                                }
                                                                aria-label={`Fulfillment status of order ${order._id}`}
                                                            >
                                                                {(FULFILLMENT_TRANSITIONS[order.fulfillmentStatus || 'pending'] || [])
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
                                                        onClick={() => handleUpdate(order._id, order.email, order.status)}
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
                                                    onClick={() => handleDelete(order._id, order.email, order)}
                                                    aria-label="delete"
                                                    color="error"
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
            
        </>
    );
};

export default ManageOrders;