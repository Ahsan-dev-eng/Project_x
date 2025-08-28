import React, { useCallback } from 'react';
import { Card, CardMedia, CardContent, Typography, Box, Button } from '@mui/material';
import { Link } from 'react-router-dom';
import StarIcon from '@mui/icons-material/Star';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import Swal from 'sweetalert2';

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
        contact,
        hospital,
        consultation_fee,
        location,
        rating,
    } = doctorInfo;

    /* const bookAppointment = useCallback(() => {
        Swal.fire({
            title: 'Success!',
            text: `Appointment with Dr. ${name} has been requested.`,
            icon: 'success',
            timer: 2000,
            showConfirmButton: false,
            toast: true,
            position: 'top-end',
            background: '#f0fff4',
            iconColor: '#2e7d32',
        });
    }, [_id, name]);
 */
    return (
        <Card
            sx={{
                width: 500,
                height: 650,
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                borderRadius: 3,
                overflow: 'hidden',
                background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                '&:hover': {
                    transform: 'scale(1.05)',
                    boxShadow: '0 8px 24px rgba(0,0,0,0.2)',
                },
            }}
        >
            <CardMedia
                component="img"
                height="180"
                image={image || 'https://via.placeholder.com/180?text=No+Image'}
                alt={name}
                sx={{
                    objectFit: 'contain',
                    p: 2,
                    bgcolor: 'grey.50',
                    borderBottom: '1px solid #e0e0e0',
                }}
            />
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
                        fontWeight: 600,
                        color: 'text.primary',
                        fontSize: '1.1rem',
                        lineHeight: 1.3,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                    }}
                >
                     {name}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Qualifications:</strong> {qualifications || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Specializations:</strong> {specializations || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                        fontSize: '0.85rem',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                    }}
                >
                    <strong>Availability:</strong> {Array.isArray(availability) && availability.length > 0 ? availability.join(', ') : 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Department:</strong> {department || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Experience:</strong> {experience ? `${experience} years` : 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Contact:</strong> {contact || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Hospital:</strong> {hospital || 'N/A'}
                </Typography>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ fontSize: '0.85rem', mb: 0.5 }}
                >
                    <strong>Location:</strong> {location || 'N/A'}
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
                    sx={{ mt: 1, mb: 0, color: 'primary.main', fontWeight: 700, fontSize: '1.2rem' }}
                >
                    ${consultation_fee?.toFixed(2) || 'N/A'}
                </Typography>
            </CardContent>
            <Box sx={{ p: 4, pt: 0, mt: 'auto' }}>
                <Button
                    component={Link}
                    to={`/book/${_id}`}
                    variant="contained"
                    color="primary"
                    fullWidth
                    sx={{
                        py: 1,
                        fontWeight: 'medium',
                        textTransform: 'none',
                        borderRadius: 2,
                        '&:hover': {
                            backgroundColor: 'primary.dark',
                        },
                    }}
                    startIcon={<EventAvailableIcon />}
                   /*  onClick={bookAppointment} */
                >
                    Book Appointment
                </Button>
            </Box>
        </Card>
    );
};

export default DoctorsInfo;