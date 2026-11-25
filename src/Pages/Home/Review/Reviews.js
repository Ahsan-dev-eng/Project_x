import React, { useEffect, useState } from 'react';
import { Container, GridLegacy as Grid, Typography, Box, CircularProgress } from '@mui/material';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import ReviewInfo from './ReviewInfo';

const Reviews = () => {
    const [reviewInfo, setReviewInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchReviews = async () => {
            try {
                const response = await api.get(endpoints.reviews);
                const reviews = Array.isArray(response.data) ? response.data : [];
                console.log(`Fetched ${reviews.length} reviews`);
                setReviewInfo(reviews);
                setError('');
            } catch (err) {
                console.error('Error fetching reviews:', err);
                setError('Failed to load reviews');
            } finally {
                setLoading(false);
            }
        };
        fetchReviews();
    }, []);

    return (
        <>
            <Container sx={{ my: 8, py: 4, maxWidth: 'lg' }}>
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
                    Customer Reviews
                </Typography>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '50vh' }}>
                        <CircularProgress color="primary" size={60} />
                    </Box>
                ) : error ? (
                    <Typography color="error" variant="h6" sx={{ textAlign: 'center', my: 4 }}>
                        {error}
                    </Typography>
                ) : reviewInfo.length === 0 ? (
                    <Typography variant="h6" sx={{ textAlign: 'center', my: 4, color: 'text.secondary' }}>
                        No reviews yet. Be the first to share your feedback!
                    </Typography>
                ) : (
                    <Grid container spacing={3}>
                        {reviewInfo.map((info, index) => (
                            <Grid item xs={12} sm={6} md={4} key={info._id}>
                                <Box
                                    sx={{
                                        transform: `rotate(${(index % 3 - 1) * 2}deg) translateX(${(index % 2) * 3}px)`,
                                        transition: 'transform 0.3s ease',
                                        '&:hover': {
                                            transform: 'rotate(10deg) translate(0, 0)',
                                            zIndex: 10,
                                        },
                                    }}
                                >
                                    <ReviewInfo reviewInfo={info} index={index} />
                                </Box>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
        </>
    );
};

export default Reviews;