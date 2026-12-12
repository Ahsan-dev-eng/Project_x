import React from 'react';
import { Box, Container, Link, Stack, Typography } from '@mui/material';
import InstagramIcon from '@mui/icons-material/Instagram';
import FacebookIcon from '@mui/icons-material/Facebook';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import LocalPharmacyIcon from '@mui/icons-material/LocalPharmacy';

const marketplaceLinks = [
    { label: 'Home', href: '/home' },
    { label: 'Explore medicines', href: '/explore' },
    { label: 'Find a doctor', href: '/doctors' },
];

const legalLinks = [
    { label: 'Terms & Conditions', href: '/terms' },
    { label: 'Privacy Policy', href: '/privacy' },
    { label: 'Disclaimer', href: '/disclaimer' },
];

const socialLinks = [
    { label: 'Instagram', href: 'https://instagram.com', icon: InstagramIcon },
    { label: 'Facebook', href: 'https://facebook.com', icon: FacebookIcon },
    { label: 'Twitter', href: 'https://twitter.com', icon: TwitterIcon },
    { label: 'LinkedIn', href: 'https://linkedin.com', icon: LinkedInIcon },
];

const footerLinkSx = {
    display: 'block',
    width: 'fit-content',
    color: 'rgba(255, 255, 255, 0.78)',
    textDecoration: 'none',
    '&:hover': { color: 'secondary.light' },
    '&:focus-visible': { outlineColor: 'secondary.light' },
};

const FooterLinkGroup = ({ title, links }) => (
    <Box>
        <Typography component="h3" variant="subtitle2" sx={{ color: 'common.white', mb: 1.5 }}>
            {title}
        </Typography>
        <Stack spacing={1}>
            {links.map((link) => (
                <Link key={link.href} href={link.href} variant="body2" sx={footerLinkSx}>
                    {link.label}
                </Link>
            ))}
        </Stack>
    </Box>
);

/** Homepage-only marketplace treatment; all existing footer destinations remain. */
const MarketplaceFooter = () => (
    <Box
        component="footer"
        sx={{
            color: 'common.white',
            bgcolor: 'primary.dark',
            borderTop: '3px solid',
            borderColor: 'secondary.main',
        }}
    >
        <Container
            maxWidth="lg"
            sx={{ pt: { xs: 5, md: 6 }, pb: { xs: 'calc(80px + env(safe-area-inset-bottom))', md: 6 } }}
        >
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: '1.4fr 0.8fr 0.8fr 1fr' },
                    gap: { xs: 4, md: 5 },
                }}
            >
                <Box>
                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 1.5 }}>
                        <Box
                            aria-hidden="true"
                            sx={{ display: 'grid', placeItems: 'center', width: 42, height: 42, borderRadius: 2, color: 'primary.dark', bgcolor: 'secondary.light' }}
                        >
                            <LocalPharmacyIcon />
                        </Box>
                        <Typography variant="h5" sx={{ color: 'inherit', fontWeight: 800 }}>
                            MediMart
                        </Typography>
                    </Stack>
                    <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.72)', maxWidth: 300 }}>
                        Browse medicines, discover doctors and explore medical research in one marketplace.
                    </Typography>
                </Box>

                <FooterLinkGroup title="Marketplace" links={marketplaceLinks} />
                <FooterLinkGroup title="Legal" links={legalLinks} />

                <Box>
                    <Typography component="h3" variant="subtitle2" sx={{ mb: 1.5 }}>
                        Contact
                    </Typography>
                    <Stack spacing={1.25}>
                        <Link href="mailto:info@medimart.com" variant="body2" sx={{ ...footerLinkSx, display: 'flex', alignItems: 'center', gap: 1, overflowWrap: 'anywhere' }}>
                            <EmailIcon sx={{ fontSize: 18, flexShrink: 0 }} />
                            info@medimart.com
                        </Link>
                        <Link href="tel:+1234567890" variant="body2" sx={{ ...footerLinkSx, display: 'flex', alignItems: 'center', gap: 1 }}>
                            <PhoneIcon sx={{ fontSize: 18 }} />
                            +1 (234) 567-890
                        </Link>
                    </Stack>
                </Box>
            </Box>

            <Box sx={{ mt: 5, pt: 3, borderTop: '1px solid rgba(255, 255, 255, 0.18)' }}>
                <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.68)', mb: 2.5 }}>
                    Disclaimer: The content provided by MediMart Inc. is for informational purposes only.
                </Typography>
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={2}
                    alignItems={{ xs: 'flex-start', sm: 'center' }}
                    justifyContent="space-between"
                >
                    <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.78)' }}>
                        © {new Date().getFullYear()} MediMart Inc. All Rights Reserved.
                    </Typography>
                    <Stack direction="row" spacing={0.75} aria-label="Social media links">
                        {socialLinks.map((social) => {
                            const Icon = social.icon;
                            return (
                                <Link
                                    key={social.label}
                                    href={social.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label={social.label}
                                    sx={{ ...footerLinkSx, p: 1, borderRadius: 1, lineHeight: 0 }}
                                >
                                    <Icon sx={{ fontSize: 24 }} />
                                </Link>
                            );
                        })}
                    </Stack>
                </Stack>
            </Box>
        </Container>
    </Box>
);

export default MarketplaceFooter;
