import React, { useState } from 'react';
import { Box, Button, Container, Paper, Stack, TextField, Typography } from '@mui/material';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import LocalPharmacyIcon from '@mui/icons-material/LocalPharmacy';
import MedicalServicesIcon from '@mui/icons-material/MedicalServices';
import MenuBookIcon from '@mui/icons-material/MenuBook';
import SearchIcon from '@mui/icons-material/Search';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import useReducedMotion from '../../Hooks/useReducedMotion';
import { fadeInUp } from '../../theme/motion';

const serviceLinks = [
    {
        icon: LocalPharmacyIcon,
        title: 'Medicine catalogue',
        detail: 'Search and filter available medicines',
        to: '/explore',
    },
    {
        icon: MedicalServicesIcon,
        title: 'Doctor directory',
        detail: 'View doctor profiles and availability',
        to: '/doctors',
    },
    {
        icon: MenuBookIcon,
        title: 'Research articles',
        detail: 'Search the medical research library',
        href: '#research-articles',
    },
];

/** Search-led public homepage hero. */
const Hero = () => {
    const prefersReducedMotion = useReducedMotion();
    const navigate = useNavigate();
    const [searchQuery, setSearchQuery] = useState('');

    const handleSearch = (event) => {
        event.preventDefault();
        const query = searchQuery.trim();
        if (!query) return;

        navigate(`/search/${encodeURIComponent(query)}`);
        setSearchQuery('');
    };

    return (
        <Box
            component="section"
            aria-labelledby="hero-title"
            sx={{
                position: 'relative',
                overflow: 'hidden',
                color: 'common.white',
                bgcolor: 'primary.dark',
            }}
        >
            <Box
                aria-hidden="true"
                sx={{
                    position: 'absolute',
                    width: { xs: 260, md: 420 },
                    height: { xs: 260, md: 420 },
                    border: '1px solid rgba(94, 234, 212, 0.2)',
                    borderRadius: '50%',
                    right: { xs: -150, md: -100 },
                    top: { xs: -120, md: -160 },
                    pointerEvents: 'none',
                }}
            />
            <Container maxWidth="lg" sx={{ position: 'relative', py: { xs: 5, md: 7 } }}>
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.15fr) minmax(320px, 0.85fr)' },
                        gap: { xs: 4, md: 6 },
                        alignItems: 'center',
                    }}
                >
                    <motion.div {...fadeInUp(prefersReducedMotion)}>
                        <Typography variant="overline" sx={{ color: 'secondary.light' }}>
                            MediMart healthcare marketplace
                        </Typography>
                        <Typography
                            component="h1"
                            id="hero-title"
                            variant="h1"
                            sx={{
                                mt: 0.5,
                                mb: 2,
                                maxWidth: 620,
                                fontSize: { xs: '2.1rem', sm: '2.55rem', lg: '3rem' },
                                lineHeight: 1.14,
                                fontWeight: 700,
                            }}
                        >
                            Medicines, doctors and research in one place.
                        </Typography>
                        <Typography
                            sx={{ color: 'rgba(255, 255, 255, 0.82)', maxWidth: 580, mb: 3, fontSize: { md: '1.0625rem' } }}
                        >
                            Search the MediMart catalogue, discover doctors, and read medical research from one place.
                        </Typography>

                        <Stack
                            component="form"
                            role="search"
                            aria-label="Homepage medicine search"
                            onSubmit={handleSearch}
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1}
                            sx={{
                                maxWidth: 620,
                                p: 1,
                                borderRadius: 3,
                                bgcolor: 'background.paper',
                                border: '1px solid rgba(255, 255, 255, 0.3)',
                            }}
                        >
                            <TextField
                                id="hero-medicine-search"
                                label="Search medicines"
                                placeholder="Enter a medicine name"
                                type="search"
                                size="small"
                                fullWidth
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                sx={{
                                    '& .MuiOutlinedInput-root': { bgcolor: 'background.paper' },
                                    '& .MuiInputLabel-root': { color: 'text.secondary' },
                                }}
                            />
                            <Button
                                type="submit"
                                variant="contained"
                                color="secondary"
                                startIcon={<SearchIcon />}
                                sx={{ minHeight: 48, px: 3, flexShrink: 0 }}
                            >
                                Search
                            </Button>
                        </Stack>

                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mt: 2.5 }}>
                            <Button
                                component={Link}
                                to="/explore"
                                variant="contained"
                                color="secondary"
                                size="large"
                                endIcon={<ArrowForwardIcon />}
                                sx={{ '&:focus-visible': { outlineColor: 'secondary.light' } }}
                            >
                                Browse medicines
                            </Button>
                            <Button
                                component={Link}
                                to="/doctors"
                                variant="outlined"
                                size="large"
                                sx={{
                                    color: 'common.white',
                                    borderColor: 'rgba(255, 255, 255, 0.65)',
                                    '&:hover': {
                                        borderColor: 'common.white',
                                        bgcolor: 'rgba(255, 255, 255, 0.08)',
                                    },
                                    '&:focus-visible': { outlineColor: 'secondary.light' },
                                }}
                            >
                                Find a doctor
                            </Button>
                        </Stack>
                    </motion.div>

                    <motion.div {...fadeInUp(prefersReducedMotion)}>
                        <Paper
                            sx={{
                                p: { xs: 2, sm: 3 },
                                borderRadius: 4,
                                border: '1px solid rgba(255, 255, 255, 0.35)',
                                bgcolor: 'background.paper',
                                color: 'text.primary',
                            }}
                        >
                            <Typography variant="h5" component="h2" sx={{ fontSize: '1.2rem' }}>
                                Explore MediMart
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
                                Choose a service to get started.
                            </Typography>
                            <Stack spacing={1}>
                                {serviceLinks.map((service) => {
                                    const Icon = service.icon;
                                    const linkProps = service.href ? { href: service.href } : { to: service.to };
                                    return (
                                        <Box
                                            key={service.title}
                                            component={service.href ? 'a' : Link}
                                            {...linkProps}
                                            sx={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 1.5,
                                                p: 1.5,
                                                border: '1px solid',
                                                borderColor: 'divider',
                                                borderRadius: 2,
                                                color: 'inherit',
                                                textDecoration: 'none',
                                                '&:hover': { bgcolor: 'rgba(20, 184, 166, 0.07)', borderColor: 'primary.light' },
                                                '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
                                            }}
                                        >
                                            <Box
                                                aria-hidden="true"
                                                sx={{
                                                    display: 'grid',
                                                    placeItems: 'center',
                                                    width: 42,
                                                    height: 42,
                                                    flexShrink: 0,
                                                    borderRadius: 2,
                                                    color: 'primary.dark',
                                                    bgcolor: 'secondary.light',
                                                }}
                                            >
                                                <Icon fontSize="small" />
                                            </Box>
                                            <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                                                <Typography variant="subtitle2" component="span" sx={{ display: 'block' }}>
                                                    {service.title}
                                                </Typography>
                                                <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                                                    {service.detail}
                                                </Typography>
                                            </Box>
                                            <ArrowForwardIcon aria-hidden="true" color="primary" fontSize="small" />
                                        </Box>
                                    );
                                })}
                            </Stack>
                        </Paper>
                    </motion.div>
                </Box>
            </Container>
        </Box>
    );
};

export default Hero;

