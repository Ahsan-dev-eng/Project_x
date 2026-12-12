import React, { useEffect, useState } from 'react';
import { Alert, Box, CircularProgress, GridLegacy as Grid } from '@mui/material';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import DoctorsInfo from '../Shared/DoctorsInfo/DoctorsInfo';
import HomepageSection from './HomepageSection';

/** An independently loaded preview of the existing public doctor directory. */
const DoctorDiscovery = () => {
    const [doctors, setDoctors] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let active = true;

        const fetchDoctors = async () => {
            try {
                const response = await api.get(endpoints.doctors, {
                    params: { page: 1, limit: 3 },
                });
                if (!active) return;
                const directory = Array.isArray(response.data.doctors) ? response.data.doctors : [];
                setDoctors(directory.slice(0, 3));
                setError('');
            } catch (err) {
                if (!active) return;
                console.error('Error fetching homepage doctors:', err);
                setDoctors([]);
                setError(err.userMessage || err.response?.data?.error || 'Failed to load doctors. Please try again later.');
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchDoctors();
        return () => {
            active = false;
        };
    }, []);

    return (
        <HomepageSection
            id="doctor-discovery"
            eyebrow="Doctor directory"
            title="Find a doctor"
            description="Explore doctor profiles, availability and consultation fees in the MediMart directory."
            actionLabel="View all doctors"
            actionTo="/doctors"
        >
            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }} aria-label="Loading doctors">
                    <CircularProgress color="primary" />
                </Box>
            ) : error ? (
                <Alert severity="error">{error}</Alert>
            ) : doctors.length === 0 ? (
                <Alert severity="info">No doctors are available in the directory at the moment.</Alert>
            ) : (
                <Grid container spacing={3}>
                    {doctors.map((doctor) => (
                        <Grid item xs={12} sm={6} md={4} key={doctor._id}>
                            <DoctorsInfo doctorInfo={doctor} />
                        </Grid>
                    ))}
                </Grid>
            )}
        </HomepageSection>
    );
};

export default DoctorDiscovery;
