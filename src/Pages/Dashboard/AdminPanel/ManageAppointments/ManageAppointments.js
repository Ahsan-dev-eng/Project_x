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
import useAuth from '../../../../Hooks/useAuth';
import swal from '../../../../services/notification';
import { Navigate } from 'react-router-dom';
import api from '../../../../services/api';
import endpoints from '../../../../services/endpoints';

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

const ManageAppointments = () => {
    const { isLoading, admin } = useAuth();
    const [appointments, setAppointments] = useState([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalAppointments, setTotalAppointments] = useState(0);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const itemsPerPage = 10;

    const fetchAppointments = useCallback(async () => {
        setLoading(true);
        try {
            const response = await api.get(endpoints.appointments, {
                params: { page, limit: itemsPerPage },
            });
            console.log('API Response:', response.data);
            setAppointments(response.data.appointments || []);
            setTotalAppointments(response.data.total || 0);
            setTotalPages(response.data.pages || 1);
            setError('');
        } catch (err) {
            console.error('Error fetching appointments:', err);
            setError(err.response?.data?.error || 'Failed to load appointments. Please try again later.');
            setAppointments([]);
            setTotalPages(1);
            setTotalAppointments(0);
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        if (admin) {
            fetchAppointments();
        } else {
            setError('Unauthorized: Admin access required');
            setLoading(false);
        }
    }, [fetchAppointments, admin]);

    const handleDelete = useCallback(async (id, email) => {
        const result = await swal.fire({
            title: 'Are you sure?',
            text: `This will permanently delete the appointment for ${email || 'the user'}!`,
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
                const response = await api.delete(endpoints.appointmentById(id));
                console.log('Delete Response:', response.data);
                if (response.data.deletedCount > 0) {
                    await swal.fire({
                        title: 'Deleted!',
                        text: 'The appointment has been deleted.',
                        icon: 'success',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    fetchAppointments();
                } else {
                    await swal.fire({
                        title: 'Error!',
                        text: 'Appointment not found.',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                    });
                }
            } catch (err) {
                console.error('Error deleting appointment:', err);
                await swal.fire({
                    title: 'Error!',
                    text: err.response?.data?.error || 'Failed to delete appointment.',
                    icon: 'error',
                    timer: 2000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                });
            }
        }
    }, [fetchAppointments]);

    const handlePageChange = useCallback((event, value) => {
        setPage(value);
    }, []);

    if (isLoading || loading) {
        return (
            <>
                
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                    <CircularProgress color="primary" size={60} />
                </Box>
               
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
                        Manage Appointments ({totalAppointments})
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
                    <Table sx={{ minWidth: 700 }} aria-label="appointments table">
                        <TableHead>
                            <TableRow>
                                <StyledTableCell align="center">Email</StyledTableCell>
                                <StyledTableCell align="center">Name</StyledTableCell>
                                <StyledTableCell align="center">Date</StyledTableCell>
                                <StyledTableCell align="center">Time</StyledTableCell>
                                <StyledTableCell align="center">Doctor</StyledTableCell>
                                <StyledTableCell align="center">Status</StyledTableCell>
                                <StyledTableCell align="center">Actions</StyledTableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {appointments.length === 0 ? (
                                <TableRow>
                                    <StyledTableCell colSpan={7} align="center">
                                        <Typography variant="body1" color="text.secondary">
                                            No appointments found
                                        </Typography>
                                    </StyledTableCell>
                                </TableRow>
                            ) : (
                                appointments.map((appointment) => (
                                    <StyledTableRow key={appointment._id}>
                                        <StyledTableCell align="center">{appointment.userEmail || appointment.email || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">{appointment.name || appointment.userName || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">{appointment.date || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">{appointment.time || 'N/A'}</StyledTableCell>
                                        <StyledTableCell align="center">
                                            {appointment.doctorId?.name
                                                || appointment.doctor
                                                || appointment.doctorId?.toString?.()
                                                || 'N/A'}
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            <Chip
                                                label={appointment.status || 'Pending'}
                                                color={
                                                    appointment.status === 'Confirmed'
                                                        ? 'success'
                                                        : appointment.status === 'Cancelled'
                                                        ? 'error'
                                                        : 'warning'
                                                }
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </StyledTableCell>
                                        <StyledTableCell align="center">
                                            <IconButton
                                                onClick={() => handleDelete(appointment._id, appointment.email)}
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

export default ManageAppointments;
