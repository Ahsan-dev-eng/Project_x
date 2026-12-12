import React from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import DashboardLayout from '../../../components/layout/DashboardLayout';
import Footer from '../../Shared/Footer/Footer';
import DashboardIcon from '@mui/icons-material/Dashboard';
import PersonIcon from '@mui/icons-material/Person';
import HistoryIcon from '@mui/icons-material/History';
import ReportIcon from '@mui/icons-material/Report';
import DescriptionIcon from '@mui/icons-material/Description';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import EventNoteIcon from '@mui/icons-material/EventNote';
import LockPersonIcon from '@mui/icons-material/LockPerson';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import HealthRecordsOverview from './HealthRecordsOverview';
import PatientHealthProfile from './PatientHealthProfile';
import MedicalHistory from './MedicalHistory';
import AllergyManagement from './AllergyManagement';
import MedicalDocumentManagement from './MedicalDocumentManagement';
import PrescriptionHistory from './PrescriptionHistory';
import ConsultationHistory from './ConsultationHistory';
import AccessConsentManagement from './AccessConsentManagement';

const BASE_PATH = '/dashboard/records';

/**
 * Patient Health Record Management shell.
 *
 * Reuses the existing dashboard layout so the module inherits the established
 * MediMart navigation, responsive drawer and theme. Only the module menu is
 * new — no second dashboard or authentication system is introduced.
 */
const HealthRecords = () => {
    const navigate = useNavigate();
    const location = useLocation();

    const activePath = location.pathname.replace(/^\/dashboard\/records\/?/, '');

    const menuItems = [
        { text: 'Overview', path: '', icon: <DashboardIcon /> },
        { text: 'Health Profile', path: 'profile', icon: <PersonIcon /> },
        { text: 'Medical History', path: 'history', icon: <HistoryIcon /> },
        { text: 'Allergies', path: 'allergies', icon: <ReportIcon /> },
        { text: 'Medical Documents', path: 'documents', icon: <DescriptionIcon /> },
        { text: 'Prescriptions', path: 'prescriptions', icon: <ReceiptLongIcon /> },
        { text: 'Consultations', path: 'consultations', icon: <EventNoteIcon /> },
        { text: 'Access & Consent', path: 'access', icon: <LockPersonIcon /> },
        {
            text: 'Back to Dashboard',
            path: null,
            icon: <ArrowBackIcon />,
            action: () => navigate('/dashboard', { replace: true }),
        },
    ].map((item) => ({
        ...item,
        active: item.path !== null && item.path === activePath,
    }));

    const handleNavigate = (item) => {
        if (item.action) {
            item.action();
            return;
        }
        navigate(`${BASE_PATH}${item.path ? `/${item.path}` : ''}`);
    };

    return (
        <DashboardLayout
            menuItems={menuItems}
            onNavigate={handleNavigate}
            title="My Health Records"
        >
            <Routes>
                <Route index element={<HealthRecordsOverview />} />
                <Route path="profile" element={<PatientHealthProfile />} />
                <Route path="history" element={<MedicalHistory />} />
                <Route path="allergies" element={<AllergyManagement />} />
                <Route path="documents" element={<MedicalDocumentManagement />} />
                <Route path="prescriptions" element={<PrescriptionHistory />} />
                <Route path="consultations" element={<ConsultationHistory />} />
                <Route path="access" element={<AccessConsentManagement />} />
            </Routes>
            <Footer />
        </DashboardLayout>
    );
};

export default HealthRecords;
