import React from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import {
    Container,
    Typography,
    TextField,
    Button,
    Card,
    CardContent,
    Box,
    Rating,
    CircularProgress
} from '@mui/material';
import swal from '../../../services/notification';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { reviewSchema } from '../../../validation/schemas';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import useAuth from '../../../Hooks/useAuth';

const Review = () => {
    const { user, isLoading: authLoading } = useAuth();
    const navigate = useNavigate();

    const {
        register,
        handleSubmit,
        control,
        reset,
        formState: { errors, isSubmitting },
    } = useForm({
        resolver: zodResolver(reviewSchema),
        mode: 'onBlur',
        defaultValues: {
            name: user?.displayName || '',
            email: user?.email || '',
            feedback: '',
            rating: 0,
        },
    });

    const onSubmit = async (values) => {
        try {
            const response = await api.post(endpoints.reviews, values);
            if (response.data.insertedId) {
                await swal.fire({
                    title: 'Review submitted successfully!',
                    text: `Thanks for your feedback on ${values.name}.`,
                    icon: 'success',
                    confirmButtonColor: '#0F766E',
                    confirmButtonText: 'OK',
                    customClass: { popup: 'swal-wide' },
                });
                reset({ name: values.name, email: values.email, feedback: '', rating: 0 });
                navigate('/', { replace: true });
            }
        } catch (err) {
            console.error('Error submitting review:', err);
            swal.fire({
                title: 'Error',
                text: err.response?.data?.error || err.userMessage || 'Failed to submit review. Please try again.',
                icon: 'error',
                confirmButtonColor: '#B91C1C',
            });
        }
    };

    if (authLoading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
            </Box>
        );
    }

    if (!user?.email) {
        console.log('Redirecting to /login from /review');
        return <Navigate to="/login" state={{ from: { pathname: '/dashboard/review' } }} replace />;
    }

    return (
        <>
            <Container sx={{ my: { xs: 4, md: 6 }, py: 4, maxWidth: 'sm' }}>
                <Typography
                    variant="h4"
                    sx={{ mb: 1, fontWeight: 800, color: 'text.primary', textAlign: 'center' }}
                >
                    Share Your Feedback
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 4, textAlign: 'center' }}
                >
                    Your review helps other patients choose with confidence.
                </Typography>
                <Card
                    sx={{
                        maxWidth: '520px',
                        mx: 'auto',
                        p: { xs: 2.5, sm: 3 },
                        borderRadius: 4,
                    }}
                >
                    <CardContent>
                        <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, color: 'primary.main' }}>
                            Your review matters
                        </Typography>
                        <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate>
                            <TextField
                                fullWidth
                                label="Name"
                                size="small"
                                sx={{ mb: 2 }}
                                {...register('name')}
                                error={!!errors.name}
                                helperText={errors.name?.message}
                                InputProps={{ readOnly: true }}
                            />
                            <TextField
                                fullWidth
                                label="Email"
                                size="small"
                                sx={{ mb: 2 }}
                                {...register('email')}
                                error={!!errors.email}
                                helperText={errors.email?.message}
                                InputProps={{ readOnly: true }}
                            />
                            <TextField
                                fullWidth
                                label="Your feedback"
                                multiline
                                rows={4}
                                sx={{ mb: 2 }}
                                {...register('feedback')}
                                error={!!errors.feedback}
                                helperText={errors.feedback?.message || 'Minimum 10 characters'}
                                required
                            />
                            <Box sx={{ mb: 2 }}>
                                <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                                    Rating
                                </Typography>
                                <Controller
                                    name="rating"
                                    control={control}
                                    render={({ field }) => (
                                        <Rating
                                            {...field}
                                            precision={1}
                                            size="large"
                                            onChange={(_, newValue) => field.onChange(newValue)}
                                        />
                                    )}
                                />
                                {errors.rating && (
                                    <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>
                                        {errors.rating.message}
                                    </Typography>
                                )}
                            </Box>
                            <Button
                                fullWidth
                                variant="contained"
                                color="primary"
                                type="submit"
                                size="large"
                                disabled={isSubmitting}
                            >
                                {isSubmitting ? 'Submitting…' : 'Submit review'}
                            </Button>
                        </Box>
                    </CardContent>
                </Card>
            </Container>
           
        </>
    );
};

export default Review;
