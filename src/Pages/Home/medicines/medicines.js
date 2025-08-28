import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Container, Grid, Typography, Box, CircularProgress, Alert } from '@mui/material';
import MedicineInfo from '../../Shared/MedicineInfo/MedicineInfo';

const Medicines = () => {
    const [medicineInfo, setMedicineInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchTopRatedMedicines = async () => {
            try {
                const response = await axios.get('http://localhost:3001/medicine_info', {
                    params: { top_rated: true, limit: 100 }
                });
                console.log('API Response:', response.data);
                const medicines = Array.isArray(response.data.medicines) ? response.data.medicines : [];
                setMedicineInfo(medicines);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching top-rated medicines:', err);
                setError(err.response?.data?.error || 'Failed to load top-rated medicines. Please try again later.');
                setMedicineInfo([]);
                setLoading(false);
            }
        };

        fetchTopRatedMedicines();
    }, []);

    return (
        <Box sx={{ backgroundColor: '#ffffffff', py: 6 }}>
            <Container ml={12} maxWidth="lg">
                <Typography
                    variant="h4"
                    align="center"
                    sx={{
                        fontWeight: 'bold',
                        mb: 4, 
                        color: 'primary.main',
                        textTransform: 'uppercase',
                        letterSpacing: 1.2 
                    }}
                >
                    Top-Rated Medicines
                </Typography>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                        <CircularProgress color="primary" />
                    </Box>
                ) : error ? (
                    <Alert severity="error" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        {error}
                    </Alert>
                ) : !Array.isArray(medicineInfo) || medicineInfo.length === 0 ? (
                    <Alert severity="info" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                        No top-rated medicines available at the moment.
                    </Alert>
                ) : (
                    <Grid container spacing={3}>
                        {medicineInfo
                            .filter((medicine) => medicine.top_rated) // Fallback filter
                            .map((medicine) => (
                                <Grid item xs={12} sm={6} md={4} key={medicine._id}>
                                    <MedicineInfo medicineInfo={medicine} />
                                </Grid>
                            ))}
                    </Grid>
                )}
            </Container>
        </Box>
    );
};

export default Medicines;