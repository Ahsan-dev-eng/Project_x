import axios from 'axios';
import React, { useEffect, useState, useCallback } from 'react';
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
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/Delete';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import useAuth from '../../../../Hooks/useAuth';
import Swal from 'sweetalert2';
import Navigations from '../../../Shared/Navigations/Navigations';
import Footer from '../../../Shared/Footer/Footer';
import { Navigate } from 'react-router-dom';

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
    const { isLoading, user, token, admin } = useAuth();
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
            const response = await axios.get('http://localhost:3001/orders', {
                params: { page, limit: itemsPerPage },
                headers: { Authorization: `Bearer ${token}` },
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
    }, [page, token]);

    useEffect(() => {
        if (admin && token) {
            fetchOrders();
        } else if (!admin) {
            setError('Unauthorized: Admin access required');
            setLoading(false);
        }
    }, [fetchOrders, admin, token]);

    const handleDelete = useCallback(async (id, email) => {
        const result = await Swal.fire({
            title: 'Are you sure?',
            text: `This will permanently delete the order for ${email || 'the user'}!`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, delete it!',
            background: '#f0fff4',
            iconColor: '#d33',
        });

        if (result.isConfirmed) {
            try {
                const response = await axios.delete(`http://localhost:3001/order/${id}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                console.log('Delete Response:', response.data);
                if (response.data.deletedCount > 0) {
                    await Swal.fire({
                        title: 'Deleted!',
                        text: 'The order has been deleted.',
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
                    await Swal.fire({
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
                await Swal.fire({
                    title: 'Error!',
                    text: err.response?.data?.error || 'Failed to delete order.',
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        }
    }, [fetchOrders, token]);

    const handleUpdate = useCallback(async (id, email, currentStatus) => {
        if (currentStatus === 'Paid') {
            await Swal.fire({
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
            const response = await axios.put(
                `http://localhost:3001/orders/${id}`,
                { status: newStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            console.log('Update Response:', response.data);
            if (response.data.modifiedCount > 0) {
                await Swal.fire({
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
                await Swal.fire({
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
            await Swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || 'Failed to update order.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
            });
        }
    }, [fetchOrders, token]);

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
                                <StyledTableCell align="center">Status</StyledTableCell>
                                <StyledTableCell align="center">Total Price</StyledTableCell>
                                <StyledTableCell align="center">Actions</StyledTableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {ordersInfo.length === 0 ? (
                                <TableRow>
                                    <StyledTableCell colSpan={8} align="center">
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
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            ${order.total_price?.toFixed(2) || '0.00'}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center' }}>
                                                <IconButton
                                                    onClick={() => handleDelete(order._id, order.email)}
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