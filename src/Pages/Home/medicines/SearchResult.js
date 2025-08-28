import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Container, Grid, Typography, Box, CircularProgress, Alert } from '@mui/material';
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
                const response = await axios.get('http://localhost:3001/medicine_info/search', {
                    params: { q: query }
                });
                console.log('Search results:', response.data);
                setMedicines(response.data || []);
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
                Search Results for "{decodeURIComponent(query || '')}"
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
                    No medicines found for "{decodeURIComponent(query || '')}".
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