import { Typography, Container, Link } from '@mui/material';
import { Box } from '@mui/system';
import React from 'react';
import InstagramIcon from '@mui/icons-material/Instagram';
import FacebookIcon from '@mui/icons-material/Facebook';
import TwitterIcon from '@mui/icons-material/Twitter';
import LinkedInIcon from '@mui/icons-material/LinkedIn';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import MarketplaceFooter from './MarketplaceFooter';

const Footer = ({ marketplace = false }) => {
  if (marketplace) {
    return <MarketplaceFooter />;
  }

  return (
    <Box
      sx={{
        backgroundColor: '#1a1a1a',
        color: '#ffffff',
        py: 6,
        borderTop: '4px solid #1976d2',
      }}
      className="text-gray-300"
    >
      <Container maxWidth="lg">
        {/* Row 1: Branding and Copyright */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            mb: 4,
          }}
        >
          <Typography
            variant="h6"
            sx={{ fontWeight: 'bold', textAlign: 'center' }}
            className="hover:text-blue-400 transition-colors duration-300"
          >
            © {new Date().getFullYear()} MediMart Inc. All Rights Reserved.
          </Typography>
        </Box>

        {/* Row 2: Social Media Icons */}
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'center',
            gap: 2,
            mb: 4,
          }}
        >
          <Link href="https://instagram.com" target="_blank" rel="noopener noreferrer" color="inherit" className="hover:text-blue-400 transition-colors duration-300">
            <InstagramIcon sx={{ fontSize: 30 }} />
          </Link>
          <Link href="https://facebook.com" target="_blank" rel="noopener noreferrer" color="inherit" className="hover:text-blue-400 transition-colors duration-300">
            <FacebookIcon sx={{ fontSize: 30 }} />
          </Link>
          <Link href="https://twitter.com" target="_blank" rel="noopener noreferrer" color="inherit" className="hover:text-blue-400 transition-colors duration-300">
            <TwitterIcon sx={{ fontSize: 30 }} />
          </Link>
          <Link href="https://linkedin.com" target="_blank" rel="noopener noreferrer" color="inherit" className="hover:text-blue-400 transition-colors duration-300">
            <LinkedInIcon sx={{ fontSize: 30 }} />
          </Link>
        </Box>

        {/* Row 3: Links and Contact Info */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', sm: 'row' },
            justifyContent: 'space-between',
            alignItems: 'center',
            textAlign: { xs: 'center', sm: 'left' },
            gap: 2,
          }}
        >
          <Box sx={{ mb: { xs: 2, sm: 0 } }}>
            <Typography variant="body2">
              <Link href="/terms" color="inherit" underline="hover" className="hover:text-blue-400 transition-colors duration-300">
                Terms & Conditions
              </Link>
              {' | '}
              <Link href="/privacy" color="inherit" underline="hover" className="hover:text-blue-400 transition-colors duration-300">
                Privacy Policy
              </Link>
              {' | '}
              <Link href="/disclaimer" color="inherit" underline="hover" className="hover:text-blue-400 transition-colors duration-300">
                Disclaimer
              </Link>
            </Typography>
            <Typography variant="body2" sx={{ mt: 1 }}>
              Disclaimer: The content provided by MediMart Inc. is for informational purposes only.
            </Typography>
          </Box>
          <Box>
            <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <EmailIcon sx={{ fontSize: 18 }} />
              <Link href="mailto:info@medimart.com" color="inherit" underline="hover" className="hover:text-blue-400 transition-colors duration-300">
                info@medimart.com
              </Link>
            </Typography>
            <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <PhoneIcon sx={{ fontSize: 18 }} />
              <Link href="tel:+1234567890" color="inherit" underline="hover" className="hover:text-blue-400 transition-colors duration-300">
                +1 (234) 567-890
              </Link>
            </Typography>
          </Box>
        </Box>
      </Container>
    </Box>
  );
};

export default Footer;