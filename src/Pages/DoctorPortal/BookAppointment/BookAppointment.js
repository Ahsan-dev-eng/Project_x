import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Container, Typography, Button, CircularProgress, Alert, Card, CardMedia, CardContent, GridLegacy as Grid } from '@mui/material';
import { DatePicker, TimePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import dayjs from 'dayjs';
import swal from '../../../services/notification';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import useAuth from '../../../../src/Hooks/useAuth'; // Adjust path to your AuthContext.js
import Navigations from '../../Shared/Navigations/Navigations';

const BookAppointment = () => {
    const { id } = useParams();
    const { user } = useAuth();
    const [doctor, setDoctor] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [date, setDate] = useState(null);
    const [time, setTime] = useState(null);

    useEffect(() => {
        const fetchDoctor = async () => {
            try {
                const response = await api.get(endpoints.doctorById(id));
                setDoctor(response.data);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching doctor:', err);
                setError('Failed to load doctor details. Please try again later.');
                setLoading(false);
            }
        };
        fetchDoctor();
    }, [id]);

    const shouldDisableDate = (selectedDate) => {
        if (!doctor || !doctor.availability || doctor.availability.length === 0) {
            return false; // No availability specified, allow all dates
        }
        const day = dayjs(selectedDate).format('dddd');
        return !doctor.availability.includes(day);
    };

    const validateAppointment = () => {
        if (!user?.email) return 'Please log in to book an appointment.';
        if (!date) return 'Please select a date.';
        if (!time) return 'Please select a time.';
        return null;
    };

    const handleSubmit = async () => {
        const validationError = validateAppointment();
        if (validationError) {
            swal.fire({
                title: 'Error!',
                text: validationError,
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
            });
            return;
        }

        try {
            const appointmentData = {
                doctorId: id,
                userEmail: user.email,
                date: date.toISOString(),
                time: time.format('HH:mm'),
            };
            const response = await api.post(endpoints.appointments, appointmentData);
            swal.fire({
                title: 'Success!',
                text: 'Appointment booked successfully.',
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
            });
            console.log('Appointment created:', response.data);
            setDate(null);
            setTime(null);
        } catch (err) {
            console.error('Error booking appointment:', err);
            const errorMessage = err.response?.data?.error || 'Failed to book appointment. Please try again later.';
            swal.fire({
                title: 'Error!',
                text: errorMessage,
                icon: 'error',
                timer: 2000,
                showConfirmButton: false,
            });
        }
    };

    const isFormValid = () => {
        return user?.email && date && time;
    };

    return (
      <>
      <Navigations />
       <LocalizationProvider dateAdapter={AdapterDayjs}>
            <Box sx={{ backgroundColor: '#f5f5f5', py: 6 }}>
                <Container maxWidth="md">
                    <Typography
                        variant="h4"
                        align="center"
                        sx={{
                            fontWeight: 'bold',
                            mb: 6,
                            color: 'primary.main',
                            textTransform: 'uppercase',
                            letterSpacing: 1.2,
                        }}
                    >
                        Book Appointment
                    </Typography>
                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                            <CircularProgress color="primary" />
                        </Box>
                    ) : error ? (
                        <Alert severity="error" sx={{ my: 2 }}>
                            {error}
                        </Alert>
                    ) : (
                        <Grid container spacing={4}>
                            <Grid item xs={12} md={4}>
                                <Card sx={{ boxShadow: 3, borderRadius: 2 }}>
                                    <CardMedia
                                        component="img"
                                        height="200"
                                        image={doctor.image || 'https://via.placeholder.com/200?text=No+Image'}
                                        alt={doctor.name}
                                        sx={{ objectFit: 'cover', borderRadius: '4px 4px 0 0' }}
                                    />
                                    <CardContent sx={{ textAlign: 'center' }}>
                                        <Typography variant="h5" sx={{ fontWeight: 'bold' }}>
                                            Dr. {doctor.name}
                                        </Typography>
                                        <Typography variant="body1" color="text.secondary">
                                            {doctor.specializations || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Rating: {doctor.rating || 0}/5
                                        </Typography>
                                    </CardContent>
                                </Card>
                            </Grid>
                            <Grid item xs={12} md={8}>
                                <Typography variant="h5" sx={{ mb: 2, fontWeight: 'bold' }}>
                                    Appointment Details
                                </Typography>
                                <Box sx={{ mb: 2 }}>
                                    <Typography>
                                        <Box component="span" sx={{ fontWeight: 'bold' }}>
                                            Availability:{' '}
                                        </Box>
                                        {Array.isArray(doctor.availability) && doctor.availability.length > 0
                                            ? doctor.availability.join(', ')
                                            : 'N/A'}
                                    </Typography>
                                    <Typography>
                                        <Box component="span" sx={{ fontWeight: 'bold' }}>
                                            Consultation Fee:{' '}
                                        </Box>
                                        ${doctor.consultation_fee?.toFixed(2) || 'N/A'}
                                    </Typography>
                                </Box>
                                <Typography variant="h6" sx={{ mb: 2 }}>
                                    Your Email
                                </Typography>
                                <Typography sx={{ mb: 4 }}>
                                    {user?.email || 'Please log in to book an appointment.'}
                                </Typography>
                                <Typography variant="h6" sx={{ mb: 2 }}>
                                    Select Date and Time
                                </Typography>
                                <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
                                    <DatePicker
                                        label="Select Date"
                                        value={date}
                                        onChange={(newValue) => setDate(newValue)}
                                        shouldDisableDate={shouldDisableDate}
                                        slotProps={{ textField: { fullWidth: true } }}
                                        minDate={dayjs()}
                                    />
                                    <TimePicker
                                        label="Select Time"
                                        value={time}
                                        onChange={(newValue) => setTime(newValue)}
                                        slotProps={{ textField: { fullWidth: true } }}
                                        minTime={dayjs().set('hour', 9).set('minute', 0)}
                                        maxTime={dayjs().set('hour', 17).set('minute', 0)}
                                    />
                                </Box>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    fullWidth
                                    onClick={handleSubmit}
                                    disabled={!isFormValid()}
                                    sx={{ mt: 4, py: 1.5, fontSize: '1rem' }}
                                >
                                    Confirm Appointment
                                </Button>
                            </Grid>
                        </Grid>
                    )}
                </Container>
            </Box>
        </LocalizationProvider> 
        
      </>
    );
};

export default BookAppointment;