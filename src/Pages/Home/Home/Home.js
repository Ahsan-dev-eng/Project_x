import { Box } from '@mui/system';

import Footer from '../../Shared/Footer/Footer';
import Navigations from '../../Shared/Navigations/Navigations';
import Chatbot from '../Banner/Chatbot';
import Medicines from '../medicines/medicines';
import Reviews from '../Review/Reviews';
import Utilities from '../Utilities/Utilities';
import Hero from '../../../components/layout/Hero';

const Home = () => {
    return (
        <Box>
            <Navigations />
            <Hero />
            <Chatbot />
            <Medicines />
            <Utilities />
            <Reviews />
            <Footer />
        </Box>
    );
};

export default Home;