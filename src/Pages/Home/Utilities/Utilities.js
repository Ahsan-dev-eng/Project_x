import React, { useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Pagination,
    Select,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import SearchIcon from '@mui/icons-material/Search';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import useAuth from '../../../Hooks/useAuth';
import HomepageSection from '../HomepageSection';
import ArticleCard from './ArticleCard';

const Utilities = () => {
    const { token } = useAuth();
    const [articles, setArticles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [category, setCategory] = useState('');
    const [sortBy, setSortBy] = useState('publication_year_desc');
    const [searchQuery, setSearchQuery] = useState('');
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        let active = true;
        const fetchCategories = async () => {
            try {
                const response = await api.get(endpoints.categories);
                if (active) setCategories(Array.isArray(response.data) ? response.data : []);
            } catch (err) {
                console.error('Error fetching categories:', err.message);
                if (active) setCategories([]);
            }
        };

        fetchCategories();
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        let active = true;
        const fetchArticles = async () => {
            setLoading(true);
            setError('');
            try {
                const path = searchQuery ? endpoints.articleSearch : endpoints.articles;
                const params = searchQuery ? { q: searchQuery } : { page, limit: 4, sortBy };
                if (category) params.category = category;

                const response = await api.get(path, { params });
                if (!active) return;
                const data = response.data;
                const fetchedArticles = searchQuery
                    ? (Array.isArray(data) ? data : [])
                    : (Array.isArray(data.articles) ? data.articles : []);
                setArticles(fetchedArticles);
                setTotalPages(searchQuery ? 1 : data.pages || 1);
            } catch (err) {
                if (!active) return;
                console.error('Error fetching articles:', err.message || err);
                setError(err.userMessage || err.response?.data?.error || err.message || 'Failed to load articles.');
                setArticles([]);
            } finally {
                if (active) setLoading(false);
            }
        };

        fetchArticles();
        return () => {
            active = false;
        };
    }, [page, category, sortBy, searchQuery, token]);

    const handleSearch = (event) => {
        event.preventDefault();
        setPage(1);
    };

    const handlePageChange = (event, value) => setPage(value);

    const handleCategoryChange = (event) => {
        setCategory(event.target.value);
        setPage(1);
    };

    const handleSortChange = (event) => {
        setSortBy(event.target.value);
        setPage(1);
    };

    return (
        <HomepageSection
            id="research-articles"
            eyebrow="Research library"
            title="Research articles"
            description="Search and browse medical research articles from the MediMart library."
            tone="paper"
        >
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 2fr) minmax(170px, 1fr) minmax(190px, 1fr)' },
                    gap: 2,
                    alignItems: 'center',
                    p: 2,
                    mb: 4,
                    bgcolor: 'background.default',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 3,
                }}
            >
                <Stack
                    component="form"
                    role="search"
                    aria-label="Article search"
                    onSubmit={handleSearch}
                    direction="row"
                    spacing={1}
                    sx={{ minWidth: 0 }}
                >
                    <TextField
                        size="small"
                        label="Search articles"
                        placeholder="Search by title"
                        fullWidth
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        InputProps={{
                            startAdornment: <SearchIcon aria-hidden="true" sx={{ mr: 1, color: 'text.secondary' }} />,
                        }}
                    />
                    <Button type="submit" variant="contained" sx={{ minHeight: 40, flexShrink: 0 }}>
                        Search
                    </Button>
                </Stack>
                <FormControl fullWidth size="small">
                    <InputLabel>Category</InputLabel>
                    <Select value={category} onChange={handleCategoryChange} label="Category">
                        <MenuItem value="">All Categories</MenuItem>
                        {categories.map((articleCategory) => (
                            <MenuItem key={articleCategory} value={articleCategory}>
                                {articleCategory}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <FormControl fullWidth size="small">
                    <InputLabel>Sort By</InputLabel>
                    <Select value={sortBy} onChange={handleSortChange} label="Sort By">
                        <MenuItem value="publication_year_desc">Publication Year (Newest)</MenuItem>
                        <MenuItem value="publication_year_asc">Publication Year (Oldest)</MenuItem>
                    </Select>
                </FormControl>
            </Box>

            {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2, py: 6 }}>
                    <CircularProgress color="primary" size={28} aria-label="Loading articles" />
                    <Typography color="text.secondary">Loading articles...</Typography>
                </Box>
            ) : error ? (
                <Alert severity="error">{error}</Alert>
            ) : (
                <>
                    {articles.length === 0 ? (
                        <Alert severity="info">No articles found.</Alert>
                    ) : (
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
                                gap: 3,
                            }}
                        >
                            {articles.map((article) => (
                                <ArticleCard key={article._id} article={article} />
                            ))}
                        </Box>
                    )}
                    {totalPages > 1 && !searchQuery && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4, overflowX: 'auto' }}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={handlePageChange}
                                color="primary"
                                siblingCount={0}
                                aria-label="Research article pages"
                            />
                        </Box>
                    )}
                </>
            )}
        </HomepageSection>
    );
};

export default Utilities;
