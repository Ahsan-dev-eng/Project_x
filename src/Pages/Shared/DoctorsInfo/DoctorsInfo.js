import React, { useEffect, useMemo, useState } from 'react';
import { Card, CardMedia, CardContent, Typography, Box, Button, Chip } from '@mui/material';
import { Link } from 'react-router-dom';
import StarIcon from '@mui/icons-material/Star';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import { motion } from 'framer-motion';
import useReducedMotion from '../../../Hooks/useReducedMotion';
import { staggerItem } from '../../../theme/motion';
import DoctorAvailabilitySummary from '../../../components/ui/DoctorAvailabilitySummary';
import { describeDoctorAvailability } from '../../../services/doctorAvailabilityView';

/** The placeholder shown when a doctor has no photograph. */
export const DOCTOR_IMAGE_PLACEHOLDER = 'https://via.placeholder.com/180?text=No+Image';

const DoctorsInfo = ({ doctorInfo }) => {
    const {
        _id,
        name,
        image,
        qualifications,
        specializations,
        department,
        experience,
        hospital,
        consultation_fee,
        rating,
        verificationStatus,
    } = doctorInfo;
    const prefersReducedMotion = useReducedMotion();

    /**
     * A photograph that cannot be loaded falls back to the placeholder instead
     * of showing a broken image.
     */
    const [imageFailed, setImageFailed] = useState(false);
    useEffect(() => {
        setImageFailed(false);
    }, [image]);

    /**
     * The availability of the doctor.
     *
     * The configured weekly schedule has the PRIORITY, the legacy weekday list
     * is the FALLBACK, and "available today" is decided in the doctor's OWN
     * time zone - never in the browser's time zone.
     */
    const availabilityView = useMemo(
        () => describeDoctorAvailability(doctorInfo),
        [doctorInfo]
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
                    /* The key makes the browser load a NEW photograph when the
                       doctor replaced it, instead of the cached one. */
                    key={image || 'no-image'}
                    component="img"
                    height="180"
                    image={imageFailed || !image ? DOCTOR_IMAGE_PLACEHOLDER : image}
                    alt={name}
                    loading="lazy"
                    onError={() => setImageFailed(true)}
                    sx={{
                        objectFit: 'contain',
                        p: 2,
                        bgcolor: 'grey.50',
                        borderBottom: '1px solid',
                        borderColor: 'divider',
                    }}
                />
                {availabilityView.availableToday && (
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
                <DoctorAvailabilitySummary view={availabilityView} />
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