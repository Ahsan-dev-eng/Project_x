import React, { useEffect, useState } from 'react';
import { GridLegacy as Grid, Box, CircularProgress, Alert } from '@mui/material';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import MedicineInfo from '../../Shared/MedicineInfo/MedicineInfo';
import HomepageSection from '../HomepageSection';

const Medicines = () => {
    const [medicineInfo, setMedicineInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        const fetchTopRatedMedicines = async () => {
            try {
                const response = await api.get(endpoints.medicines, {
                    params: { top_rated: true, limit: 100 },
                });
                if (!active) return;
                const medicines = Array.isArray(response.data.medicines) ? response.data.medicines : [];
                setMedicineInfo(medicines);
                setError('');
            } catch (err) {
                if (!active) return;
                console.error('Error fetching top-rated medicines:', err);
                setError(err.userMessage || err.response?.data?.error || 'Failed to load top-rated medicines. Please try again later.');
                setMedicineInfo([]);
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchTopRatedMedicines();
        return () => {
            active = false;
        };
    }, []);

    return (
        <HomepageSection
            id="featured-medicines"
            eyebrow="From the catalogue"
            title="Featured medicines"
            description="Top-rated medicines currently returned by the MediMart catalogue."
            actionLabel="View all medicines"
            actionTo="/explore"
            tone="paper"
        >
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }} aria-label="Loading featured medicines">
                    <CircularProgress color="primary" />
                </Box>
            ) : error ? (
                <Alert severity="error">{error}</Alert>
            ) : medicineInfo.length === 0 ? (
                <Alert severity="info">No top-rated medicines available at the moment.</Alert>
            ) : (
                <Grid container spacing={3}>
                    {medicineInfo.slice(0, 8).map((medicine) => (
                        <Grid item xs={12} sm={6} md={4} lg={3} key={medicine._id}>
                            <MedicineInfo medicineInfo={medicine} />
                        </Grid>
                    ))}
                </Grid>
            )}
        </HomepageSection>
    );
};

export default Medicines;
