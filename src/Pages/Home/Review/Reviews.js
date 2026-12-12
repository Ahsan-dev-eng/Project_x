import React, { useEffect, useState } from 'react';
import { GridLegacy as Grid, Box, CircularProgress, Alert } from '@mui/material';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import ReviewInfo from './ReviewInfo';
import HomepageSection from '../HomepageSection';

const Reviews = () => {
    const [reviewInfo, setReviewInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;
        const fetchReviews = async () => {
            try {
                const response = await api.get(endpoints.reviews);
                if (!active) return;
                setReviewInfo(Array.isArray(response.data) ? response.data : []);
                setError('');
            } catch (err) {
                if (!active) return;
                console.error('Error fetching reviews:', err);
                setReviewInfo([]);
                setError('Failed to load reviews');
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchReviews();
        return () => {
            active = false;
        };
    }, []);

    return (
        <HomepageSection
            id="customer-reviews"
            eyebrow="Customer feedback"
            title="Customer reviews"
            description="Feedback shared by MediMart customers."
        >
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }} aria-label="Loading customer reviews">
                    <CircularProgress color="primary" />
                </Box>
            ) : error ? (
                <Alert severity="error">{error}</Alert>
            ) : reviewInfo.length === 0 ? (
                <Alert severity="info">No reviews yet. Be the first to share your feedback!</Alert>
            ) : (
                <Grid container spacing={3}>
                    {reviewInfo.map((info) => (
                        <Grid item xs={12} sm={6} md={4} key={info._id}>
                            <ReviewInfo reviewInfo={info} />
                        </Grid>
                    ))}
                </Grid>
            )}
        </HomepageSection>
    );
};

export default Reviews;
