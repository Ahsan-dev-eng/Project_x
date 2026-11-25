import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Container, GridLegacy as Grid, Typography, Box, CircularProgress, Alert } from '@mui/material';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import MedicineInfo from '../../Shared/MedicineInfo/MedicineInfo';

const SearchResults = () => {
    const { query } = useParams();
    const [medicines, setMedicines] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchSearchResults = async () => {
            setLoading(true);
            try {
                const response = await api.get(endpoints.medicineSearch, {
                    params: { q: query }
                });
                console.log('Search results:', response.data);
                const results = Array.isArray(response.data)
                    ? response.data
                    : response.data?.medicines || [];
                setMedicines(results);
                setError('');
                setLoading(false);
            } catch (err) {
                console.error('Error fetching search results:', err);
                setError(err.response?.data?.error || 'Failed to load search results.');
                setMedicines([]);
                setLoading(false);
            }
        };
        if (query) {
            fetchSearchResults();
        } else {
            setError('No search query provided.');
            setLoading(false);
        }
    }, [query]);

    return (
        <Container sx={{ mt: 12, py: 4 }}>
            <Typography variant="h4" align="center" gutterBottom sx={{ fontWeight: 'bold', color: 'primary.main' }}>
                Search Results for "{query || ''}"
            </Typography>
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                    <CircularProgress color="secondary" />
                </Box>
            ) : error ? (
                <Alert severity="error" sx={{ my: 2 }}>
                    {error}
                </Alert>
            ) : !Array.isArray(medicines) || medicines.length === 0 ? (
                <Alert severity="info" sx={{ my: 2 }}>
                    No medicines found for "{query || ''}".
                </Alert>
            ) : (
                <Grid container spacing={3} sx={{ mt: 2 }}>
                    {medicines.map((medicine) => (
                        <Grid item xs={12} sm={6} md={4} key={medicine._id}>
                            <MedicineInfo medicineInfo={medicine} />
                        </Grid>
                    ))}
                </Grid>
            )}
        </Container>
    );
};

export default SearchResults;