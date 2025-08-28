import React, { useState } from 'react';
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
    Alert,
    CircularProgress
} from '@mui/material';
import axios from 'axios';
import Swal from 'sweetalert2';
import useAuth from '../../../Hooks/useAuth';
import Navigations from '../../Shared/Navigations/Navigations';
import Footer from '../../Shared/Footer/Footer';

const Review = () => {
    const { user, isLoading: authLoading } = useAuth();
    const navigate = useNavigate();
    const [reviewInfo, setReviewInfo] = useState({
        name: user?.displayName || '',
        email: user?.email || '',
        feedback: '',
        rating: 0,
    });
    const [errors, setErrors] = useState({
        feedback: '',
        rating: '',
    });

    const handleReviewInfo = (e) => {
        const { name, value } = e.target;
        setReviewInfo({ ...reviewInfo, [name]: value });
        setErrors({ ...errors, [name]: '' });
    };

    const handleRatingChange = (event, newValue) => {
        setReviewInfo({ ...reviewInfo, rating: newValue });
        setErrors({ ...errors, rating: '' });
    };

    const validateForm = () => {
        let valid = true;
        const newErrors = { feedback: '', rating: '' };
        if (reviewInfo.feedback.length < 10) {
            newErrors.feedback = 'Feedback must be at least 10 characters long';
            valid = false;
        }
        if (!reviewInfo.rating) {
            newErrors.rating = 'Please provide a rating';
            valid = false;
        }
        setErrors(newErrors);
        return valid;
    };

    const handleSubmitReviewInfo = async (e) => {
        e.preventDefault();
        if (!validateForm()) {
            console.log('Validation failed:', errors);
            return;
        }
        try {
            console.log('Submitting review:', reviewInfo);
            const response = await axios.post('http://localhost:3001/reviews', reviewInfo);
            if (response.data.insertedId) {
                const reviewHtml = `
                    <div style="font-family: Arial, sans-serif; padding: 20px; border: 2px solid #1976d2; border-radius: 10px; background: #f9fbfc;">
                        <h2 style="color: #1976d2; text-align: center; margin-bottom: 20px;">Thank You for Your Review!</h2>
                        <p><strong>Name:</strong> ${reviewInfo.name}</p>
                        <p><strong>Email:</strong> ${reviewInfo.email}</p>
                        <p><strong>Rating:</strong> ${'★'.repeat(reviewInfo.rating)}${'☆'.repeat(5 - reviewInfo.rating)}</p>
                        <p><strong>Feedback:</strong> ${reviewInfo.feedback}</p>
                        <div style="text-align: center; margin-top: 20px;">
                            <small style="color: #555;">Submitted on ${new Date().toLocaleDateString()}</small>
                        </div>
                    </div>
                `;
                Swal.fire({
                    title: 'Review Submitted Successfully!',
                    html: reviewHtml,
                    icon: 'success',
                    confirmButtonColor: '#3085d6',
                    confirmButtonText: 'OK',
                    customClass: {
                        popup: 'swal-wide',
                    },
                }).then((result) => {
                    if (result.isConfirmed) {
                        e.target.reset();
                        setReviewInfo({ ...reviewInfo, feedback: '', rating: 0 });
                        navigate('/', { replace: true });
                    }
                });
            }
        } catch (err) {
            console.error('Error submitting review:', err);
            Swal.fire({
                title: 'Error',
                text: 'Failed to submit review. Please try again.',
                icon: 'error',
                confirmButtonColor: '#d33',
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
        return <Navigate to="/login" state={{ from: { pathname: '/review' } }} replace />;
    }

    return (
        <>
           
            <Container sx={{ my: 8, py: 4, maxWidth: 'sm' }}>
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
                    Share Your Feedback
                </Typography>
                <Card
                    sx={{
                        borderRadius: 3,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                        background: 'linear-gradient(135deg, #ffffff, #f9fbfc)',
                        maxWidth: '500px',
                        mx: 'auto',
                        p: 3,
                    }}
                >
                    <CardContent>
                        <Typography variant="h6" sx={{ fontWeight: 600, mb: 2, color: '#1976d2' }}>
                            Your Review Matters!
                        </Typography>
                        <form onSubmit={handleSubmitReviewInfo}>
                            <TextField
                                fullWidth
                                label="Name"
                                name="name"
                                value={reviewInfo.name}
                                disabled
                                sx={{ mb: 2 }}
                                size="small"
                            />
                            <TextField
                                fullWidth
                                label="Email"
                                name="email"
                                value={reviewInfo.email}
                                disabled
                                sx={{ mb: 2 }}
                                size="small"
                            />
                            <TextField
                                fullWidth
                                label="Your Feedback"
                                name="feedback"
                                value={reviewInfo.feedback}
                                onChange={handleReviewInfo}
                                multiline
                                rows={4}
                                error={!!errors.feedback}
                                helperText={errors.feedback}
                                sx={{ mb: 2 }}
                                required
                            />
                            <Box sx={{ mb: 2 }}>
                                <Typography variant="body1" sx={{ fontWeight: 600, mb: 1 }}>
                                    Rating
                                </Typography>
                                <Rating
                                    name="rating"
                                    value={reviewInfo.rating}
                                    onChange={handleRatingChange}
                                    precision={1}
                                    size="large"
                                    sx={{
                                        '& .MuiRating-iconFilled': { color: '#1976d2' },
                                        '& .MuiRating-iconHover': { color: '#21cbf3' },
                                    }}
                                />
                                {errors.rating && (
                                    <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>
                                        {errors.rating}
                                    </Typography>
                                )}
                            </Box>
                            <Button
                                fullWidth
                                variant="contained"
                                color="primary"
                                type="submit"
                                sx={{
                                    py: 1.5,
                                    borderRadius: 2,
                                    '&:hover': {
                                        transform: 'scale(1.05)',
                                        boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
                                    },
                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                }}
                            >
                                Submit Review
                            </Button>
                        </form>
                    </CardContent>
                </Card>
            </Container>
           
        </>
    );
};

export default Review;
