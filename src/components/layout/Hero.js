import React from 'react';
import { Box, Button, Container, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import SupportAgentIcon from '@mui/icons-material/SupportAgent';
import LockIcon from '@mui/icons-material/Lock';
import { motion } from 'framer-motion';
import useReducedMotion from '../../Hooks/useReducedMotion';
import { fadeInUp } from '../../theme/motion';
import TrustBadge from '../ui/TrustBadge';

const trustSignals = [
    { icon: VerifiedUserIcon, label: 'Licensed Pharmacy', detail: 'Verified & compliant' },
    { icon: LocalShippingIcon, label: 'Fast Delivery', detail: 'Same-day dispatch' },
    { icon: SupportAgentIcon, label: 'Pharmacist Support', detail: '7 days a week' },
    { icon: LockIcon, label: 'Secure Payments', detail: 'Encrypted checkout' },
];

/**
 * Home page hero with headline, calls to action and trust signals.
 * Fully responsive: stacked on mobile, split layout from `md` upwards.
 */
const Hero = () => {
    const prefersReducedMotion = useReducedMotion();

    return (
        <Box
            component="section"
            sx={{
                position: 'relative',
                overflow: 'hidden',
                background: 'linear-gradient(135deg, #ECFEFF 0%, #F0FDFA 45%, #F8FAFC 100%)',
                borderBottom: '1px solid',
                borderColor: 'divider',
                pt: { xs: 6, md: 10 },
                pb: { xs: 6, md: 8 },
            }}
        >
            <Box
                aria-hidden="true"
                sx={{
                    position: 'absolute',
                    top: -120,
                    right: -80,
                    width: 420,
                    height: 420,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(20,184,166,0.18) 0%, rgba(20,184,166,0) 70%)',
                    pointerEvents: 'none',
                }}
            />
            <Box
                aria-hidden="true"
                sx={{
                    position: 'absolute',
                    bottom: -160,
                    left: -100,
                    width: 380,
                    height: 380,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(15,118,110,0.12) 0%, rgba(15,118,110,0) 70%)',
                    pointerEvents: 'none',
                }}
            />

            <Container maxWidth="lg" sx={{ position: 'relative' }}>
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: { xs: '1fr', md: '1.15fr 0.85fr' },
                        gap: { xs: 4, md: 6 },
                        alignItems: 'center',
                    }}
                >
                    <Box>
                        <motion.div {...fadeInUp(prefersReducedMotion)}>
                            <Typography variant="overline" sx={{ color: 'primary.main', fontWeight: 700 }}>
                                Your trusted healthcare marketplace
                            </Typography>
                        </motion.div>


                        <motion.div
                            {...fadeInUp(prefersReducedMotion)}
                            transition={{ duration: prefersReducedMotion ? 0 : 0.35, delay: prefersReducedMotion ? 0 : 0.06 }}
                        >
                            <Typography
                                variant="h1"
                                sx={{
                                    fontSize: { xs: '2.25rem', sm: '2.75rem', md: '3.5rem' },
                                    fontWeight: 800,
                                    lineHeight: 1.12,
                                    color: 'text.primary',
                                    mb: 2,
                                }}
                            >
                                Medicines and doctors,{' '}
                                <Box component="span" sx={{ color: 'primary.main' }}>
                                    delivered with care
                                </Box>
                            </Typography>
                        </motion.div>

                        <motion.div
                            {...fadeInUp(prefersReducedMotion)}
                            transition={{ duration: prefersReducedMotion ? 0 : 0.35, delay: prefersReducedMotion ? 0 : 0.12 }}
                        >
                            <Typography
                                variant="body1"
                                sx={{ color: 'text.secondary', maxWidth: 560, mb: 3.5, fontSize: { xs: '1rem', md: '1.125rem' } }}
                            >
                                Order verified medicines, consult licensed specialists and manage every
                                appointment from a single, secure dashboard.
                            </Typography>
                        </motion.div>

                        <motion.div
                            {...fadeInUp(prefersReducedMotion)}
                            transition={{ duration: prefersReducedMotion ? 0 : 0.35, delay: prefersReducedMotion ? 0 : 0.18 }}
                        >
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                <Button
                                    component={Link}
                                    to="/explore"
                                    variant="contained"
                                    size="large"
                                    fullWidth
                                    sx={{ sm: 'auto', minWidth: 180 }}
                                >
                                    Browse medicines
                                </Button>
                                <Button
                                    component={Link}
                                    to="/doctors"
                                    variant="outlined"
                                    color="primary"
                                    size="large"
                                    fullWidth
                                    sx={{ sm: 'auto', minWidth: 180 }}
                                >
                                    Find a doctor
                                </Button>
                            </Stack>
                        </motion.div>
                    </Box>

                    {/* Visual panel: hidden on small phones to keep the fold clean */}
                    <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
                        <motion.div
                            initial={{ opacity: 0, scale: prefersReducedMotion ? 1 : 0.96 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ duration: prefersReducedMotion ? 0 : 0.45, delay: prefersReducedMotion ? 0 : 0.1 }}
                        >
                            <Box
                                sx={{
                                    borderRadius: 6,
                                    overflow: 'hidden',
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    bgcolor: 'background.paper',
                                    boxShadow: '0 24px 48px -12px rgba(15, 23, 42, 0.18)',
                                }}
                            >
                                <Box
                                    sx={{
                                        height: 200,
                                        background: 'linear-gradient(135deg, #0F766E 0%, #14B8A6 55%, #5EEAD4 100%)',
                                        display: 'grid',
                                        placeItems: 'center',
                                    }}
                                >
                                    <LocalShippingIcon sx={{ fontSize: 72, color: 'rgba(255,255,255,0.9)' }} />
                                </Box>
                                <Box sx={{ p: 3 }}>
                                    <Typography variant="subtitle2" color="text.secondary">
                                        On-time delivery
                                    </Typography>
                                    <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
                                        98% of orders arrive ahead of schedule
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary">
                                        Tracked dispatch with pharmacist verification at every step.
                                    </Typography>
                                </Box>
                            </Box>
                        </motion.div>
                    </Box>
                </Box>

                {/* Trust signals */}
                <Box sx={{ mt: { xs: 5, md: 7 }, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
                    {trustSignals.map((signal, index) => (
                        <TrustBadge
                            key={signal.label}
                            icon={signal.icon}
                            label={signal.label}
                            detail={signal.detail}
                            delay={0.22 + index * 0.06}
                        />
                    ))}
                </Box>
            </Container>
        </Box>
    );
};

export default Hero;

