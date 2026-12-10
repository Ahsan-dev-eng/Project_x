import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Box,
    Chip,
    Container,
    Divider,
    GridLegacy as Grid,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import BadgeIcon from '@mui/icons-material/Badge';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import dayjs from 'dayjs';
import EmptyState from '../../../components/healthRecords/EmptyState';
import ErrorState from '../../../components/healthRecords/ErrorState';
import LoadingState from '../../../components/healthRecords/LoadingState';
import {
    applicationStatusLabel,
    applicationStatusTone,
} from '../../../services/doctorApplicationsService';
import {
    describeDoctorDashboardError,
    fetchDoctorProfile,
} from '../../../services/doctorDashboardService';

/**
 * One labelled value of the professional profile.
 *
 * A value the backend did not send is shown as a dash instead of an empty
 * space, so the profile never looks broken.
 */
const ProfileField = ({ label, value }) => (
    <Box role="group" aria-label={label} sx={{ minWidth: 0 }}>
        <Typography
            variant="caption"
            color="text.secondary"
            sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}
        >
            {label}
        </Typography>
        <Typography role="definition" variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>
            {value || '—'}
        </Typography>
    </Box>
);

/**
 * Doctor Dashboard — My Profile.
 *
 * A READ-ONLY view of the doctor's own professional profile, taken from
 * `GET /doctor/profile`. The backend resolves the profile from the verified
 * token, so there is no doctor id anywhere in the request.
 *
 * The licence NUMBER is never part of the response — only whether one is on
 * file — so it can never be displayed here.
 *
 * Editing the profile is not part of this phase.
 */
const DoctorProfile = () => {
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    /** A late response must never write into an unmounted component. */
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const loadProfile = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const result = await fetchDoctorProfile();
            if (!mountedRef.current) return;
            setProfile(result);
        } catch (err) {
            if (!mountedRef.current) return;
            setProfile(null);
            setError(
                describeDoctorDashboardError(
                    err,
                    'We could not load your doctor profile. Please try again.'
                )
            );
        } finally {
            if (mountedRef.current) setLoading(false);
        }
    }, []);

    useEffect(() => {
        loadProfile();
    }, [loadProfile]);

    if (loading) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <LoadingState label="Loading your profile…" minHeight={280} />
            </Container>
        );
    }

    if (error) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <ErrorState message={error} onRetry={loadProfile} retryLabel="Try again" />
            </Container>
        );
    }

    if (!profile) {
        return (
            <Container maxWidth="lg" sx={{ py: { xs: 2, md: 4 } }}>
                <EmptyState
                    icon={<BadgeIcon />}
                    title="No doctor profile found"
                    description="Your MediMart account is not linked to a doctor profile yet."
                />
            </Container>
        );
    }


    const availability =
        Array.isArray(profile.availability) && profile.availability.length
            ? profile.availability.join(', ')
            : '';

    const experience =
        typeof profile.experience === 'number'
            ? `${profile.experience} ${profile.experience === 1 ? 'year' : 'years'}`
            : '';

    return (
        <Container maxWidth="lg" sx={{ py: { xs: 2, md: 3 } }}>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 3 }}>
                <BadgeIcon color="primary" />
                <Box sx={{ minWidth: 0 }}>
                    <Typography variant="h4" sx={{ fontWeight: 800 }}>
                        My Profile
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        The professional information patients see in the MediMart doctor directory.
                    </Typography>
                </Box>
            </Stack>

            <Paper
                sx={{
                    p: { xs: 2.5, sm: 3.5 },
                    mb: 3,
                    borderRadius: 3,
                    boxShadow: '0 10px 30px -12px rgba(15, 23, 42, 0.14)',
                    border: '1px solid',
                    borderColor: 'divider',
                }}
            >
                <Stack
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    justifyContent="space-between"
                    sx={{ flexWrap: 'wrap', gap: 1.5 }}
                >
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {profile.name || 'Unnamed doctor'}
                    </Typography>
                    <Chip
                        icon={<VerifiedUserIcon />}
                        label={applicationStatusLabel(profile.verificationStatus)}
                        color={applicationStatusTone(profile.verificationStatus)}
                        size="small"
                        sx={{ fontWeight: 700 }}
                    />
                </Stack>

                <Divider sx={{ my: 2.5 }} />

                <Grid container spacing={3}>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Full name" value={profile.name} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Account email" value={profile.email} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Specialization" value={profile.specializations} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Department" value={profile.department} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Qualifications" value={profile.qualifications} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Experience" value={experience} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Hospital" value={profile.hospital} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Location" value={profile.location} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Contact" value={profile.contact} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField label="Availability" value={availability} />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Consultation fee"
                            value={
                                profile.consultation_fee
                                    ? `$${profile.consultation_fee.toFixed(2)}`
                                    : ''
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Patient rating"
                            value={profile.rating ? `${profile.rating.toFixed(1)} / 5` : ''}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Licence on file"
                            value={profile.licenseNumberOnFile ? 'Yes' : 'Not on file'}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Approved on"
                            value={
                                profile.verifiedAt
                                    ? dayjs(profile.verifiedAt).format('D MMM YYYY')
                                    : ''
                            }
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={4}>
                        <ProfileField
                            label="Profile completion"
                            value={`${profile.profileCompletion}%`}
                        />
                    </Grid>
                </Grid>
            </Paper>

            <EmptyState
                compact
                icon={<BadgeIcon />}
                title="Editing your profile is not available yet"
                description="Your professional information is managed through the MediMart doctor verification process for now."
            />
        </Container>
    );
};

export default DoctorProfile;

