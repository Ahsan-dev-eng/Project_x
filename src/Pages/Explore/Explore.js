import React, { useEffect, useState, useCallback } from 'react';
import {
    Container,
    GridLegacy as Grid,
    Typography,
    Box,
    CircularProgress,
    Alert,
    TextField,
    Slider,
    Collapse,
    IconButton,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Pagination,
    Button,
} from '@mui/material';
import FilterListIcon from '@mui/icons-material/FilterList';
import api from '../../services/api';
import endpoints from '../../services/endpoints';
import MedicineInfo from '../Shared/MedicineInfo/MedicineInfo';
import Navigations from '../Shared/Navigations/Navigations';
import Footer from '../Shared/Footer/Footer';
import Chatbot from '../Home/Banner/Chatbot';

const ITEMS_PER_PAGE = 12;

const fetchMedicines = async (params) => {
    try {
        const response = await api.get(endpoints.medicines, { params });
        console.log('API Response:', response.data);
        return {
            medicines: Array.isArray(response.data.medicines) ? response.data.medicines : [],
            totalPages: response.data.pages || 1,
            error: null,
        };
    } catch (err) {
        console.error('Error fetching medicines:', err);
        return {
            medicines: [],
            totalPages: 1,
            error: err.response?.data?.error || 'Failed to load medicines. Please try again later.',
        };
    }
};

const Explore = () => {
    const [medicineInfo, setMedicineInfo] = useState([]);
    const [totalPages, setTotalPages] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [searchQuery, setSearchQuery] = useState('');
    const [priceRange, setPriceRange] = useState([0, 20000]);
    const [category, setCategory] = useState('');
    const [sort, setSort] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    const loadMedicines = useCallback(async () => {
        setLoading(true);
        const params = {
            search: searchQuery,
            minPrice: priceRange[0],
            maxPrice: priceRange[1],
            category,
            sort,
            page,
            limit: ITEMS_PER_PAGE,
        };
        const { medicines, totalPages, error } = await fetchMedicines(params);
        setMedicineInfo(medicines);
        setTotalPages(totalPages);
        setError(error || '');
        setLoading(false);
    }, [searchQuery, priceRange, category, sort, page]);

    useEffect(() => {
        loadMedicines();
    }, [loadMedicines]);

    const handleSearchChange = useCallback((e) => {
        setSearchQuery(e.target.value);
        setPage(1);
    }, []);

    const handlePriceRangeChange = useCallback((event, newValue) => {
        setPriceRange(newValue);
        setPage(1);
    }, []);

    const handleCategoryChange = useCallback((event) => {
        setCategory(event.target.value);
        setPage(1);
    }, []);

    const handleSortChange = useCallback((event) => {
        setSort(event.target.value);
        setPage(1);
    }, []);

    const handlePageChange = useCallback((event, value) => {
        setPage(value);
    }, []);

    const toggleFilters = useCallback(() => {
        setShowFilters((prev) => !prev);
    }, []);

    const handleResetFilters = useCallback(() => {
        setSearchQuery('');
        setPriceRange([0, 20000]);
        setCategory('');
        setSort('');
        setPage(1);
    }, []);

    return (
        <>
            <Navigations />
            <Container sx={{ my: 8, py: 4, maxWidth: 'lg' }}>
                <Typography
                    variant="h4"
                    align="center"
                    gutterBottom
                    sx={{ fontWeight: 'bold', color: 'primary.main', mb: 4 }}
                >
                    Our <Box component="span" sx={{ color: 'secondary.main' }}>Medicine Collections</Box>
                </Typography>
                <Box sx={{ mb: 4, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2, alignItems: 'center' }}>
                    <TextField
                        fullWidth
                        label="Search Medicines"
                        variant="outlined"
                        value={searchQuery}
                        onChange={handleSearchChange}
                        sx={{ maxWidth: { sm: '400px' } }}
                    />
                    <FormControl sx={{ minWidth: '150px' }}>
                        <InputLabel>Sort By</InputLabel>
                        <Select value={sort} label="Sort By" onChange={handleSortChange}>
                            <MenuItem value="">None</MenuItem>
                            <MenuItem value="price-asc">Price: Low to High</MenuItem>
                            <MenuItem value="price-desc">Price: High to Low</MenuItem>
                        </Select>
                    </FormControl>
                    <IconButton
                        color="primary"
                        onClick={toggleFilters}
                        sx={{ display: { sm: 'none' } }}
                    >
                        <FilterListIcon />
                    </IconButton>
                </Box>
                <Collapse in={showFilters || window.innerWidth >= 600} sx={{ mb: 3 }}>
                    <Box
                        sx={{
                            display: 'flex',
                            flexDirection: { xs: 'column', sm: 'row' },
                            gap: 2,
                            p: 2,
                            bgcolor: 'grey.100',
                            borderRadius: 2,
                            alignItems: 'center',
                        }}
                    >
                        <Box sx={{ flex: 1 }}>
                            <Typography variant="body1" sx={{ mb: 1 }}>
                                Price Range: ${priceRange[0]} - ${priceRange[1]}
                            </Typography>
                            <Slider
                                value={priceRange}
                                onChange={handlePriceRangeChange}
                                valueLabelDisplay="auto"
                                min={0}
                                max={20000}
                                step={100}
                                sx={{ maxWidth: '300px' }}
                            />
                        </Box>
                        <FormControl sx={{ minWidth: '150px' }}>
                            <InputLabel>Category</InputLabel>
                            <Select value={category} label="Category" onChange={handleCategoryChange}>
                                <MenuItem value="">All Categories</MenuItem>
                                <MenuItem value="Pain Relief">Pain Relief</MenuItem>
                                <MenuItem value="Antibiotics">Antibiotics</MenuItem>
                                <MenuItem value="Antacids">Antacids</MenuItem>
                                <MenuItem value="Others">Others</MenuItem>
                            </Select>
                        </FormControl>
                        <Button
                            variant="outlined"
                            color="secondary"
                            onClick={handleResetFilters}
                            sx={{ minWidth: '150px', height: 'fit-content' }}
                        >
                            Reset Filters
                        </Button>
                    </Box>
                </Collapse>
                {loading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', my: 4 }}>
                        <CircularProgress color="primary" />
                    </Box>
                ) : error ? (
                    <Alert severity="error" sx={{ my: 2, maxWidth: '600px', mx: 'auto' }}>
                        {error}
                    </Alert>
                ) : !medicineInfo.length ? (
                    <Alert severity="info" sx={{ my: 2, maxWidth: '600px', mx: 'auto' }}>
                        No medicines match your criteria.
                    </Alert>
                ) : (
                    <>
                        <Grid container spacing={3}>
                            {medicineInfo.map((medicine) => (
                                <Grid item xs={12} sm={6} md={4} key={medicine._id}>
                                    <MedicineInfo medicineInfo={medicine} />
                                </Grid>
                            ))}
                        </Grid>
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={handlePageChange}
                                color="primary"
                                size="large"
                            />
                        </Box>
                    </>
                )}
            </Container>
            <Footer />
            <Chatbot />
        </>
    );
};

export default Explore;