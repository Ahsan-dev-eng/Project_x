
import React, { useState, useEffect } from 'react';
import { Box, Container, Typography, GridLegacy as Grid, Card, CardContent, Button, CircularProgress, Alert, Modal } from '@mui/material';
import { DatePicker, TimePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import useAuth from '../../../Hooks/useAuth';

const MyAppointment = () => {
    const { user, token } = useAuth();
    const [appointments, setAppointments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [openModal, setOpenModal] = useState(false);
    const [selectedAppointment, setSelectedAppointment] = useState(null);
    const [newDate, setNewDate] = useState(null);
    const [newTime, setNewTime] = useState(null);
    const [doctorAvailability, setDoctorAvailability] = useState([]);
    const [availableTimes, setAvailableTimes] = useState([]);

    useEffect(() => {
        const fetchAppointments = async () => {
            if (!user?.email) {
                setError('Please log in to view your appointments.');
                setLoading(false);
                return;
            }
            try {
                const response = await api.get(endpoints.appointmentsByUser(user.email));
                console.log('Fetched appointments:', response.data);
                setAppointments(Array.isArray(response.data) ? response.data : []);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching appointments:', err.response?.data || err.message);
                setError(err.response?.data?.error || 'Failed to load appointments. Please try again later.');
                setLoading(false);
            }
        };
        fetchAppointments();
    }, [user?.email, token]);

    const handleOpenModal = async (appointment) => {
        setSelectedAppointment(appointment);
        setNewDate(dayjs(appointment.date));
        setNewTime(dayjs(`2000-01-01T${appointment.time}:00`));
        setOpenModal(true);

        // Fetch doctor's availability
        try {
            const doctorId = appointment.doctorId?._id || appointment.doctorId;
            const response = await api.get(endpoints.doctorAvailability(doctorId));
            console.log('Doctor availability:', response.data.availability);
            setDoctorAvailability(response.data.availability);
            // Set initial available times for the current date
            const initialDate = dayjs(appointment.date).format('YYYY-MM-DD');
            const dateAvailability = response.data.availability.find(a => a.date === initialDate);
            setAvailableTimes(dateAvailability ? dateAvailability.times : []);
        } catch (err) {
            console.error('Error fetching doctor availability:', err.response?.data || err.message);
            swal.fire({
                title: 'Error!',
                text: 'Failed to load doctor availability. Please select any date/time.',
                icon: 'warning',
                timer: 2000,
                showConfirmButton: false,
            });
            setDoctorAvailability([]);
            setAvailableTimes([]);
        }
    };

    const handleCloseModal = () => {
        setOpenModal(false);
        setSelectedAppointment(null);
        setNewDate(null);
        setNewTime(null);
        setDoctorAvailability([]);
        setAvailableTimes([]);
    };

    const handleDateChange = (date) => {
        setNewDate(date);
        const formattedDate = date ? date.format('YYYY-MM-DD') : null;
        const dateAvailability = doctorAvailability.find(a => a.date === formattedDate);
        setAvailableTimes(dateAvailability ? dateAvailability.times : []);
        setNewTime(null); // Reset time when date changes
    };

    const handleReschedule = async () => {
        if (!newDate || !newTime) {
            swal.fire({
                title: 'Error!',
                text: 'Please select a new date and time.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
            });
            return;
        }

        try {
            const updatedAppointment = {
                date: newDate.toISOString(),
                time: newTime.format('HH:mm'),
            };
            const response = await api.put(endpoints.appointmentById(selectedAppointment._id), updatedAppointment);
            if (response.data.modifiedCount === 1) {
                swal.fire({
                    title: 'Success!',
                    text: 'Appointment rescheduled successfully.',
                    icon: 'success',
                    timer: 2000,
                    showConfirmButton: false,
                });
                handleCloseModal();
                const refreshed = await api.get(endpoints.appointmentsByUser(user.email));
                setAppointments(Array.isArray(refreshed.data) ? refreshed.data : []);
            } else {
                throw new Error('No changes made to the appointment.');
            }
        } catch (err) {
            console.error('Error rescheduling appointment:', err.response?.data || err.message);
            swal.fire({
                title: 'Error!',
                text: err.response?.data?.error || 'Failed to reschedule appointment. Please try again later.',
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
            });
        }
    };

    const handleCancel = (appointmentId) => {
        swal.fire({
            title: 'Are you sure?',
            text: 'You will not be able to recover this appointment!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#d33',
            cancelButtonColor: '#3085d6',
            confirmButtonText: 'Yes, cancel it!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await api.delete(endpoints.appointmentById(appointmentId));
                    if (response.data.deletedCount === 1) {
                        swal.fire({
                            title: 'Cancelled!',
                            text: 'Your appointment has been cancelled.',
                            icon: 'success',
                            timer: 2000,
                            showConfirmButton: false,
                        });
                        const refreshed = await api.get(endpoints.appointmentsByUser(user.email));
                        setAppointments(Array.isArray(refreshed.data) ? refreshed.data : []);
                    } else {
                        throw new Error('Appointment not found.');
                    }
                } catch (err) {
                    console.error('Error cancelling appointment:', err.response?.data || err.message);
                    swal.fire({
                        title: 'Error!',
                        text: err.response?.data?.error || 'Failed to cancel appointment. Please try again later.',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                    });
                }
            }
        });
    };

    const handlePay = (appointment) => {
        swal.fire({
            title: 'Confirm Payment',
            text: `Pay $${appointment.doctorId?.consultation_fee?.toFixed(2) || 'N/A'} for your appointment with ${appointment.doctorId?.name || 'Unknown Doctor'}?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Yes, pay!'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    console.log('Initiating payment for appointment:', appointment._id);
                    const response = await api.put(endpoints.appointmentPayment(appointment._id), {});
                    console.log('Payment response:', response.data);
                    if (response.data.modifiedCount === 1) {
                        const refreshed = await api.get(endpoints.appointmentsByUser(user.email));
                        console.log('Refreshed appointments:', refreshed.data);
                        setAppointments(Array.isArray(refreshed.data) ? refreshed.data : []);
                        try {
                            generateInvoice(appointment);
                            swal.fire({
                                title: 'Paid!',
                                text: 'Payment successful. Invoice downloaded.',
                                icon: 'success',
                                timer: 2000,
                                showConfirmButton: false,
                            });
                        } catch (pdfError) {
                            console.error('Error generating invoice:', pdfError);
                            swal.fire({
                                title: 'Payment Successful',
                                text: 'Payment was successful, but failed to generate invoice. Please try again.',
                                icon: 'warning',
                                timer: 3000,
                                showConfirmButton: false,
                            });
                        }
                    } else {
                        throw new Error('Payment response did not confirm modification.');
                    }
                } catch (err) {
                    console.error('Error paying for appointment:', err.response?.data || err.message);
                    swal.fire({
                        title: 'Error!',
                        text: err.response?.data?.error || 'Failed to pay for appointment. Please try again later.',
                        icon: 'error',
                        timer: 2000,
                        showConfirmButton: false,
                    });
                }
            }
        });
    };

    const generateInvoice = (appointment) => {
        try {
            console.log('Generating invoice for appointment:', JSON.stringify(appointment, null, 2));
            if (!appointment?.doctorId?.name || !appointment?.userEmail || !appointment?.date || !appointment?.time || !appointment?.doctorId?.consultation_fee) {
                throw new Error('Invalid appointment data for invoice generation.');
            }

            const doc = new jsPDF({ putOnlyUsedFonts: true, compress: true });
            doc.setFont('helvetica', 'normal');

            doc.setFillColor(0, 102, 204);
            doc.rect(0, 0, 210, 30, 'F');
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(22);
            doc.setTextColor(255, 255, 255);
            doc.text('MediMart Healthcare', 20, 20);
            doc.setFontSize(12);
            doc.text('Appointment Invoice', 160, 20, { align: 'right' });

            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            doc.setFontSize(10);
            doc.text('MediMart Healthcare Services', 20, 40);
            doc.text('123 Health Street, Medical City, MC 12345', 20, 46);
            doc.text('Phone: +1 (800) 555-1234', 20, 52);
            doc.text('Email: support@medimart.com', 20, 58);
            doc.text('Website: www.medimart.com', 20, 64);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text('Invoice Details', 140, 40);
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(10);
            doc.text(`Invoice ID: ${appointment._id}`, 140, 48);
            doc.text(`Issue Date: ${dayjs().format('YYYY-MM-DD')}`, 140, 54);
            doc.text(`Payment Date: ${dayjs().format('YYYY-MM-DD HH:mm')}`, 140, 60);

            doc.setDrawColor(0, 102, 204);
            doc.setLineWidth(0.5);
            doc.line(20, 70, 190, 70);

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(14);
            doc.setTextColor(0, 0, 0);
            doc.text('Appointment Details', 20, 80);
            try {
                autoTable(doc, {
                    startY: 85,
                    head: [['Field', 'Details']],
                    body: [
                        ['Doctor Name', appointment.doctorId.name],
                        ['User Email', appointment.userEmail],
                        ['Appointment Date', dayjs(appointment.date).format('YYYY-MM-DD')],
                        ['Appointment Time', appointment.time],
                        ['Consultation Fee', `$${appointment.doctorId.consultation_fee.toFixed(2)}`],
                        ['Status', 'Paid'],
                    ],
                    theme: 'grid',
                    headStyles: {
                        fillColor: [0, 102, 204],
                        textColor: [255, 255, 255],
                        fontStyle: 'bold',
                        fontSize: 11,
                    },
                    bodyStyles: {
                        textColor: [0, 0, 0],
                        fontSize: 10,
                    },
                    alternateRowStyles: {
                        fillColor: [240, 240, 240],
                    },
                    margin: { left: 20, right: 20 },
                    styles: {
                        cellPadding: 3,
                        font: 'helvetica',
                    },
                });
            } catch (tableError) {
                console.error('Error rendering autoTable:', tableError);
                doc.setFont('helvetica', 'normal');
                doc.setFontSize(10);
                let y = 90;
                doc.text(`Doctor Name: ${appointment.doctorId.name}`, 20, y);
                doc.text(`User Email: ${appointment.userEmail}`, 20, y + 6);
                doc.text(`Appointment Date: ${dayjs(appointment.date).format('YYYY-MM-DD')}`, 20, y + 12);
                doc.text(`Appointment Time: ${appointment.time}`, 20, y + 18);
                doc.text(`Consultation Fee: $${appointment.doctorId.consultation_fee.toFixed(2)}`, 20, y + 24);
                doc.text(`Status: Paid`, 20, y + 30);
                doc.lastAutoTable = { finalY: y + 40 };
            }

            const tableBottomY = doc.lastAutoTable?.finalY || 140;
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(12);
            doc.text(`Total: $${appointment.doctorId.consultation_fee.toFixed(2)}`, 190, tableBottomY + 10, { align: 'right' });

            doc.setFont('helvetica', 'bold');
            doc.setFontSize(40);
            doc.setTextColor(0, 128, 0);
            doc.text('PAID', 105, tableBottomY + 50, { align: 'center', angle: -0 });
            doc.setDrawColor(0, 128, 0);
            doc.setLineWidth(1);
            doc.circle(105, tableBottomY + 50, 30, 'S');

            doc.setDrawColor(0, 102, 204);
            doc.line(20, 260, 190, 260);
            doc.setFont('helvetica', 'italic');
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.text('Thank you for choosing MediMart Healthcare Services!', 105, 270, { align: 'center' });
            doc.text('For inquiries, contact us at support@medimart.com or +1 (800) 555-1234', 105, 276, { align: 'center' });

            doc.save(`MediMart_Invoice_${appointment._id}.pdf`);
            console.log('Invoice generated and saved successfully.');
        } catch (pdfError) {
            console.error('Error in generateInvoice:', pdfError);
            throw pdfError;
        }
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
                    <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                        <CircularProgress color="primary" />
                    </Box>
                ) : error ? (
                    <Alert severity="error" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        {error}
                    </Alert>
                ) : appointments.length === 0 ? (
                    <Alert severity="info" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        No appointments found.
                    </Alert>
                ) : (
                    <Grid container spacing={3}>
                        {appointments.map((appointment) => (
                            <Grid item xs={12} sm={6} md={4} key={appointment._id}>
                                <Card sx={{
                                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                    borderRadius: 2,
                                    transition: 'transform 0.2s',
                                    '&:hover': { transform: 'scale(1.02)' },
                                }}>
                                    <CardContent sx={{ bgcolor: '#fff', p: 3 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 'bold', color: '#333' }}>
                                            {appointment.doctorId?.name || 'Unknown Doctor'}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Date: {dayjs(appointment.date).format('YYYY-MM-DD')}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Time: {appointment.time}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 1 }}>
                                            Status: {appointment.status}
                                        </Typography>
                                        <Typography variant="body2" sx={{ color: '#666', mb: 2 }}>
                                            Fee: ${appointment.doctorId?.consultation_fee?.toFixed(2) || 'N/A'}
                                        </Typography>
                                        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                                            <Button
                                                variant="outlined"
                                                color="primary"
                                                size="small"
                                                onClick={() => handleOpenModal(appointment)}
                                                sx={{ flexGrow: 1 }}
                                            >
                                                Reschedule
                                            </Button>
                                            <Button
                                                variant="outlined"
                                                color="error"
                                                size="small"
                                                onClick={() => handleCancel(appointment._id)}
                                                sx={{ flexGrow: 1 }}
                                            >
                                                Cancel
                                            </Button>
                                            {appointment.status !== 'Paid' && (
                                                <Button
                                                    variant="contained"
                                                    color="success"
                                                    size="small"
                                                    onClick={() => handlePay(appointment)}
                                                    sx={{ flexGrow: 1 }}
                                                >
                                                    Pay
                                                </Button>
                                            )}
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>

            <Modal open={openModal} onClose={handleCloseModal}>
                <Box sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    width: { xs: '90%', sm: 400 },
                    bgcolor: 'background.paper',
                    boxShadow: 24,
                    p: 4,
                    borderRadius: 2,
                }}>
                    <Typography variant="h6" sx={{ mb: 3, fontWeight: 'bold', color: '#333' }}>
                        Reschedule Appointment
                    </Typography>
                    <LocalizationProvider dateAdapter={AdapterDayjs}>
                        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                            <DatePicker
                                label="New Date"
                                value={newDate}
                                onChange={handleDateChange}
                                minDate={dayjs()}
                                shouldDisableDate={(date) => {
                                    const formattedDate = date.format('YYYY-MM-DD');
                                    return !doctorAvailability.some(a => a.date === formattedDate);
                                }}
                                slotProps={{ textField: { size: 'small', fullWidth: true } }}
                            />
                            <TimePicker
                                label="New Time"
                                value={newTime}
                                onChange={(newValue) => setNewTime(newValue)}
                                minTime={dayjs().set('hour', 9).set('minute', 0)}
                                maxTime={dayjs().set('hour', 17).set('minute', 0)}
                                shouldDisableTime={(time, clockType) => {
                                    if (clockType === 'hours') {
                                        const formattedTime = `${time.hour().toString().padStart(2, '0')}:00`;
                                        return !availableTimes.includes(formattedTime);
                                    }
                                    return time.minute() !== 0; // Only allow :00 minutes
                                }}
                                slotProps={{ textField: { size: 'small', fullWidth: true } }}
                            />
                            <Box sx={{ display: 'flex', gap: 2 }}>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    onClick={handleReschedule}
                                    fullWidth
                                >
                                    Save Changes
                                </Button>
                                <Button
                                    variant="outlined"
                                    color="secondary"
                                    onClick={handleCloseModal}
                                    fullWidth
                                >
                                    Cancel
                                </Button>
                            </Box>
                        </Box>
                    </LocalizationProvider>
                </Box>
            </Modal>
        </Box>
    );
};

export default MyAppointment;
