/* eslint-disable no-undef */ // Temporary directive to bypass no-undef if ESLint misbehaves
import React, { useEffect, useState, useMemo } from 'react';
import {
    Container,
    GridLegacy as Grid,
    Typography,
    Box,
    CircularProgress,
    Alert,
    TextField,
    Select,
    MenuItem,
    Slider,
    Button,
    Pagination,
    InputLabel,
    FormControl,
} from '@mui/material';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import { Link } from 'react-router-dom';
import DoctorsInfo from '../Shared/DoctorsInfo/DoctorsInfo';
import debounce from 'lodash.debounce';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import Navigations from '../Shared/Navigations/Navigations';
import Chatbot from '../Home/Banner/Chatbot';

const Doctors = () => {
    const [doctorInfo, setDoctorInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [search, setSearch] = useState('');
    const [specializations, setSpecializations] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [minRating, setMinRating] = useState(0);
    const [availability, setAvailability] = useState('');
    const [sort, setSort] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalDoctors, setTotalDoctors] = useState(0);
    const [specializationsList, setSpecializationsList] = useState([]);
    const [specializationsLoading, setSpecializationsLoading] = useState(true);

    // Log to confirm handlePageChange is defined
    console.log('Defining handlePageChange');
    const handlePageChange = (e, value) => {
        console.log('handlePageChange called with page:', value);
        setPage(value);
    };

    // Fetch unique specializations from backend
    useEffect(() => {
        const fetchSpecializations = async () => {
            try {
                setSpecializationsLoading(true);
                const response = await api.get(endpoints.doctorSpecializations);
                console.log('Specializations fetched:', response.data);
                setSpecializationsList(response.data);
                setSpecializationsLoading(false);
            } catch (err) {
                console.error('Error fetching specializations:', {
                    message: err.message,
                    status: err.response?.status,
                    data: err.response?.data,
                });
                setSpecializationsLoading(false);
            }
        };
        fetchSpecializations();
    }, []);

    // Debounced function to fetch doctors with filters
    const fetchDoctors = useMemo(
        () => debounce(async (filters) => {
            try {
                setLoading(true);
                console.log('Fetching doctors with filters:', filters);
                const params = {
                    search: filters.search || undefined,
                    minPrice: filters.minPrice ? parseFloat(filters.minPrice) : undefined,
                    maxPrice: filters.maxPrice ? parseFloat(filters.maxPrice) : undefined,
                    minRating: filters.minRating || undefined,
                    specializations: filters.specializations || undefined,
                    availability: filters.availability || undefined,
                    sort: filters.sort || undefined,
                    page: filters.page,
                    limit: 6,
                };
                const response = await api.get(endpoints.doctors, { params });
                console.log('API Response:', response.data);
                const doctors = Array.isArray(response.data.doctors) ? response.data.doctors : [];
                setDoctorInfo(doctors);
                setTotalPages(response.data.pages || 1);
                setTotalDoctors(response.data.total || 0);
                setError('');
                setLoading(false);
            } catch (err) {
                console.error('Error fetching doctors:', {
                    message: err.message,
                    response: err.response?.data,
                    status: err.response?.status,
                    headers: err.response?.headers,
                });
                setError(err.response?.data?.error || 'Failed to load doctors. Check the backend connection or database.');
                setDoctorInfo([]);
                setTotalPages(1);
                setTotalDoctors(0);
                setLoading(false);
            }
        }, 500),
        []
    );

    // Trigger fetchDoctors when filters or page change
    useEffect(() => {
        if (!specializationsLoading) {
            fetchDoctors({
                search,
                minPrice,
                maxPrice,
                minRating,
                specializations,
                availability,
                sort,
                page,
            });
        }
    }, [search, minPrice, maxPrice, minRating, specializations, availability, sort, page, fetchDoctors, specializationsLoading]);

    useEffect(() => {
        return () => fetchDoctors.cancel();
    }, [fetchDoctors]);

    // Handler for search input
    const handleSearchChange = (e) => {
        setSearch(e.target.value);
        setPage(1);
    };

    // Handler for specializations dropdown
    const handleSpecializationsChange = (e) => {
        setSpecializations(e.target.value);
        setPage(1);
    };

    // Handler for minimum fee input
    const handleMinPriceChange = (e) => {
        setMinPrice(e.target.value);
        setPage(1);
    };

    // Handler for maximum fee input
    const handleMaxPriceChange = (e) => {
        setMaxPrice(e.target.value);
        setPage(1);
    };

    // Handler for rating slider
    const handleRatingChange = (e, newValue) => {
        setMinRating(newValue);
        setPage(1);
    };

    // Handler for availability dropdown
    const handleAvailabilityChange = (e) => {
        setAvailability(e.target.value);
        setPage(1);
    };

    // Handler for sort dropdown
    const handleSortChange = (e) => {
        setSort(e.target.value);
        setPage(1);
    };

    // Handler to reset all filters
    const handleResetFilters = () => {
        setSearch('');
        setSpecializations('');
        setMinPrice('');
        setMaxPrice('');
        setMinRating(0);
        setAvailability('');
        setSort('');
        setPage(1);
        setError('');
    };

    return (
        <>
            <Navigations />
            <Chatbot />
            <Box sx={{ backgroundColor: '#ffffffff', py: 6 }}>
                <Container maxWidth="lg">
                    <Typography
                        variant="h4"
                        align="center"
                        sx={{
                            fontWeight: 'bold',
                            mb: 4,
                            color: 'primary.main',
                            textTransform: 'uppercase',
                            letterSpacing: 1.2,
                        }}
                    >
                        Our Doctors
                    </Typography>

                    {/* Entry points for the doctor self-registration flow. Both
                        routes are protected, so an anonymous visitor is sent
                        through the existing login flow. */}
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            justifyContent: 'center',
                            gap: 1.5,
                            mb: 4,
                        }}
                    >
                        <Button
                            component={Link}
                            to="/doctor/apply"
                            variant="outlined"
                            color="primary"
                            startIcon={<MedicalServicesIcon />}
                        >
                            Are you a doctor? Apply to join MediMart
                        </Button>
                        <Button
                            component={Link}
                            to="/doctor/application/status"
                            variant="text"
                            color="primary"
                            startIcon={<AssignmentTurnedInIcon />}
                        >
                            Check my application status
                        </Button>
                    </Box>


                    {/* Search and Filters */}
                    <Box sx={{ mb: 4, display: 'flex', flexWrap: 'wrap', gap: 2 }}>
                        <TextField
                            label="Search by Name"
                            variant="outlined"
                            value={search}
                            onChange={handleSearchChange}
                            sx={{ flex: '1 1 200px', minWidth: '200px' }}
                        />
                        <FormControl sx={{ flex: '1 1 200px', minWidth: '200px' }} disabled={specializationsLoading}>
                            <InputLabel>Specializations</InputLabel>
                            <Select
                                value={specializations}
                                onChange={handleSpecializationsChange}
                                label="Specializations"
                            >
                                <MenuItem value="">Any</MenuItem>
                                {specializationsList.map((spec) => (
                                    <MenuItem key={spec} value={spec}>
                                        {spec}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                        <TextField
                            label="Min Fee"
                            type="number"
                            variant="outlined"
                            value={minPrice}
                            onChange={handleMinPriceChange}
                            sx={{ flex: '1 1 150px', minWidth: '150px' }}
                        />
                        <TextField
                            label="Max Fee"
                            type="number"
                            variant="outlined"
                            value={maxPrice}
                            onChange={handleMaxPriceChange}
                            sx={{ flex: '1 1 150px', minWidth: '150px' }}
                        />
                        <FormControl sx={{ flex: '1 1 200px', minWidth: '200px' }}>
                            <InputLabel>Availability</InputLabel>
                            <Select
                                value={availability}
                                onChange={handleAvailabilityChange}
                                label="Availability"
                            >
                                <MenuItem value="">Any</MenuItem>
                                <MenuItem value="Monday">Monday</MenuItem>
                                <MenuItem value="Tuesday">Tuesday</MenuItem>
                                <MenuItem value="Wednesday">Wednesday</MenuItem>
                                <MenuItem value="Thursday">Thursday</MenuItem>
                                <MenuItem value="Friday">Friday</MenuItem>
                                <MenuItem value="Saturday">Saturday</MenuItem>
                                <MenuItem value="Sunday">Sunday</MenuItem>
                            </Select>
                        </FormControl>
                        <Box sx={{ flex: '1 1 200px', minWidth: '200px' }}>
                            <Typography gutterBottom>Minimum Rating: {minRating}</Typography>
                            <Slider
                                value={minRating}
                                onChange={handleRatingChange}
                                min={0}
                                max={5}
                                step={0.5}
                                marks
                                valueLabelDisplay="auto"
                            />
                        </Box>
                        <FormControl sx={{ flex: '1 1 200px', minWidth: '200px' }}>
                            <InputLabel>Sort By</InputLabel>
                            <Select
                                value={sort}
                                onChange={handleSortChange}
                                label="Sort By"
                            >
                                <MenuItem value="">None</MenuItem>
                                <MenuItem value="fee-asc">Fee: Low to High</MenuItem>
                                <MenuItem value="fee-desc">Fee: High to Low</MenuItem>
                                <MenuItem value="rating-desc">Rating: High to Low</MenuItem>
                            </Select>
                        </FormControl>
                        <Button
                            variant="outlined"
                            color="secondary"
                            onClick={handleResetFilters}
                            sx={{ alignSelf: 'center' }}
                        >
                            Reset Filters
                        </Button>
                    </Box>

                    {/* Doctors List */}
                    {loading ? (
                        <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                            <CircularProgress color="primary" />
                        </Box>
                    ) : error ? (
                        <Alert severity="error" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                            {error}
                        </Alert>
                    ) : !Array.isArray(doctorInfo) || doctorInfo.length === 0 ? (
                        <Alert severity="info" sx={{ my: 2, mx: 'auto', maxWidth: '600px' }}>
                            No doctors available. Total doctors in database: {totalDoctors}. Try resetting filters or checking filter values.
                        </Alert>
                    ) : (
                        <>
                            <Grid container spacing={3}>
                                {doctorInfo.map((doctor) => (
                                    <Grid item xs={12} sm={6} md={4} key={doctor._id}>
                                        <DoctorsInfo doctorInfo={doctor} />
                                    </Grid>
                                ))}
                            </Grid>
                            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                                {typeof handlePageChange === 'function' ? (
                                    <Pagination
                                        count={totalPages}
                                        page={page}
                                        onChange={handlePageChange}
                                        color="primary"
                                    />
                                ) : (
                                    <Alert severity="error">Pagination error: handlePageChange is not defined</Alert>
                                )}
                            </Box>
                        </>
                    )}
                </Container>
            </Box>
        </>
    );
};

export default Doctors;