import { Box } from '@mui/system';

import Footer from '../../Shared/Footer/Footer';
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
            <Footer marketplace />
        </Box>
    );
};

export default Home;
