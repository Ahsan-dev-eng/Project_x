import { Box } from '@mui/system';

import MarketplaceFooter from '../../Shared/Footer/MarketplaceFooter';
import Navigations from '../../Shared/Navigations/Navigations';
import Chatbot from '../Banner/Chatbot';
import DoctorDiscovery from '../DoctorDiscovery';
import MedicineCategories from '../MedicineCategories';
import Medicines from '../medicines/medicines';
import Reviews from '../Review/Reviews';
import Utilities from '../Utilities/Utilities';
import Hero from '../../../components/layout/Hero';

const Home = () => {
    return (
        <Box sx={{ bgcolor: 'background.default' }}>
            <Navigations />
            <Box component="main">
                <Hero />
                <MedicineCategories />
                <Medicines />
                <DoctorDiscovery />
                <Utilities />
                <Reviews />
            </Box>
            <Chatbot />
            <MarketplaceFooter />
        </Box>
    );
};

export default Home;
