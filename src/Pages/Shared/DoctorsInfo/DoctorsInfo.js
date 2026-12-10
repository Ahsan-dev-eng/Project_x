import React from 'react';
import { Card, CardMedia, CardContent, Typography, Box, Button, Chip, Stack } from '@mui/material';
import { Link } from 'react-router-dom';
import StarIcon from '@mui/icons-material/Star';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import { motion } from 'framer-motion';
import useReducedMotion from '../../../Hooks/useReducedMotion';
import { staggerItem } from '../../../theme/motion';

const DoctorsInfo = ({ doctorInfo }) => {
    const {
        _id,
        name,
        image,
        qualifications,
        specializations,
        availability,
        department,
        experience,
        hospital,
        consultation_fee,
        rating,
        verificationStatus,
    } = doctorInfo;
    const prefersReducedMotion = useReducedMotion();

    const availabilityDays = Array.isArray(availability) ? availability : [];
    const isAvailableToday = availabilityDays.includes(
        new Date().toLocaleDateString('en-US', { weekday: 'long' })
    );

    /**
     * Only an APPROVED doctor can be booked.
     *
     * The backend enforces the same rule: both the availability endpoint and
     * the booking endpoint answer 404 `appointment/doctor-not-available` for
     * a doctor that is not approved. The directory therefore never offers a
     * booking that the backend would refuse.
     */
    const isBookable = verificationStatus === 'approved';

    return (
        <motion.div
            variants={staggerItem(prefersReducedMotion)}
            initial="hidden"
            animate="show"
            style={{ height: '100%' }}
        >
        <Card
            sx={{
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                '&:hover': {
                    boxShadow: '0 10px 30px -8px rgba(15, 23, 42, 0.14)',
                    borderColor: 'rgba(15, 118, 110, 0.35)',
                },
            }}
        >
            <Box sx={{ position: 'relative' }}>
                <CardMedia
                    component="img"
                    height="180"
                    image={image || 'https://via.placeholder.com/180?text=No+Image'}
                    alt={name}
                    loading="lazy"
                    sx={{
                        objectFit: 'contain',
                        p: 2,
                        bgcolor: 'grey.50',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                    }}
                />
                {isAvailableToday && (
                    <Chip
                        label="Available today"
                        size="small"
                        color="success"
                        sx={{
                            position: 'absolute',
                            top: 10,
                            left: 10,
                            fontWeight: 700,
                            boxShadow: '0 1px 3px rgba(15, 23, 42, 0.15)',
                        }}
                    />
                )}
            </Box>
            <CardContent
                sx={{
                    flexGrow: 1,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 1,
                    p: 2,
                    pb: 0,
                }}
            >
                <Typography
                    variant="h6"
                    sx={{
                        fontWeight: 700,
                        color: 'text.primary',
                        fontSize: '1.05rem',
                        lineHeight: 1.35,
                    }}
                >
                     {name}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem' }}
                >
                    <strong>Qualifications:</strong> {qualifications || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem' }}
                >
                    <strong>Specializations:</strong> {specializations || 'N/A'}
                </Typography>
                <Box>
                    <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                        Availability
                    </Typography>
                    <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        flexWrap="wrap"
                        sx={{ mt: 0.5 }}
                    >
                        {availabilityDays.length > 0 ? (
                            availabilityDays.map((day) => (
                                <Chip
                                    key={day}
                                    label={day.slice(0, 3)}
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    sx={{ fontSize: '0.7rem', height: 24 }}
                                />
                            ))
                        ) : (
                            <Chip label="Not specified" size="small" variant="outlined" />
                        )}
                    </Stack>
                </Box>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem' }}
                >
                    <strong>Department:</strong> {department || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem' }}
                >
                    <strong>Experience:</strong> {experience ? `${experience} years` : 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem' }}
                >
                    <strong>Hospital:</strong> {hospital || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontSize: '0.8rem' }}
                >
                    <StarIcon color="warning" fontSize="small" />
                    <strong>Rating:</strong> {rating || 0}/5
                </Typography>
                <Typography
                    variant="h6"
                    sx={{ mt: 'auto', pt: 1, mb: 0, color: 'primary.main', fontWeight: 700, fontSize: '1.2rem' }}
                >
                    ${consultation_fee?.toFixed(2) || 'N/A'}
                </Typography>
            </CardContent>
            <Box sx={{ p: 2, pt: 0 }}>
                {isBookable ? (
                    <Button
                        component={Link}
                        to={`/book/${_id}`}
                        variant="contained"
                        color="primary"
                        fullWidth
                        size="large"
                        startIcon={<EventAvailableIcon />}
                    >
                        Book Appointment
                    </Button>
                ) : (
                    <Button
                        variant="outlined"
                        color="inherit"
                        fullWidth
                        size="large"
                        disabled
                        startIcon={<EventAvailableIcon />}
                    >
                        Booking unavailable
                    </Button>
                )}
            </Box>
        </Card>
        </motion.div>
    );
};

export default DoctorsInfo;