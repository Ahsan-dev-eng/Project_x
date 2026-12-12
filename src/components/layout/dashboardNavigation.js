import DashboardIcon from '@mui/icons-material/Dashboard';
import LocalPharmacyIcon from '@mui/icons-material/LocalPharmacy';
import ShoppingCartIcon from '@mui/icons-material/ShoppingCart';
import BorderColorIcon from '@mui/icons-material/BorderColor';
import EventNoteIcon from '@mui/icons-material/EventNote';
import MedicalInformationIcon from '@mui/icons-material/MedicalInformation';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import Inventory2Icon from '@mui/icons-material/Inventory2';
import CategoryIcon from '@mui/icons-material/Category';
import PeopleIcon from '@mui/icons-material/People';
import EventAvailableIcon from '@mui/icons-material/EventAvailable';
import GroupIcon from '@mui/icons-material/Group';

/**
 * Shared navigation definitions for the authenticated dashboard shells.
 *
 * Only destinations that already have a verified route are included here.
 * Settings and MediBot are deliberately absent because this phase must not
 * expose a new route or integrate the public-homepage chatbot. Patient Records
 * for doctors is also absent as a standalone entry: the verified route is
 * contextual and requires a patient id, so it remains reachable from My
 * Patients rather than becoming a misleading top-level destination.
 */
export const patientNavigationItems = [
    { text: 'Overview', path: '/dashboard', icon: DashboardIcon },
    { text: 'Medicines', path: '/explore', icon: LocalPharmacyIcon },
    { text: 'Cart', path: '/purchase', icon: ShoppingCartIcon },
    { text: 'My Orders', path: '/dashboard/myorders', icon: BorderColorIcon },
    { text: 'My Appointments', path: '/dashboard/myappointments', icon: EventNoteIcon },
    { text: 'Health Records', path: '/dashboard/records', icon: MedicalInformationIcon },
    {
        text: 'Doctor Application/Status',
        path: '/doctor/application/status',
        icon: AssignmentTurnedInIcon,
    },
];

export const adminNavigationItems = [
    { text: 'Admin Overview', path: '/dashboard', icon: DashboardIcon },
    { text: 'Manage Orders', path: '/dashboard/manageorders', icon: BorderColorIcon },
    { text: 'Manage Products', path: '/dashboard/manageproducts', icon: Inventory2Icon },
    { text: 'Add Products', path: '/dashboard/addproducts', icon: CategoryIcon },
    { text: 'Inventory', path: '/dashboard/manageinventory', icon: Inventory2Icon },
    {
        text: 'Manage Appointments',
        path: '/dashboard/manageappointments',
        icon: EventNoteIcon,
    },
    { text: 'Manage Doctors', path: '/dashboard/managedoctors', icon: PeopleIcon },
    { text: 'Make Admin', path: '/dashboard/makeadmin', icon: GroupIcon },
];

/**
 * The approved Doctor menu also names Patient Records. Its existing route is
 * contextual (`/doctor/dashboard/patients/:patientId/records`) and cannot be
 * represented as a standalone link without a patient id, so My Patients keeps
 * that existing workflow reachable without inventing a route.
 */
export const DEFERRED_DOCTOR_DESTINATIONS = [
    'Patient Records',
    'MediBot',
    'Settings',
];

export const doctorNavigationItems = [
    { text: 'Doctor Overview', path: '/doctor/dashboard', icon: DashboardIcon },
    {
        text: 'My Appointments',
        path: '/doctor/dashboard/appointments',
        icon: EventNoteIcon,
    },
    { text: 'My Patients', path: '/doctor/dashboard/patients', icon: PeopleIcon },
    {
        text: 'Availability',
        path: '/doctor/dashboard/availability',
        icon: EventAvailableIcon,
    },
];

/**
 * Whether a navigation destination represents the current page. Overview
 * entries match exactly; section entries also match their verified child
 * routes (for example an appointment detail page).
 */
export const isNavigationItemActive = (pathname, item) => {
    if (!item?.path) return false;
    if (item.path === '/dashboard' || item.path === '/doctor/dashboard') {
        return pathname === item.path;
    }
    return pathname === item.path || pathname.startsWith(`${item.path}/`);
};

export default patientNavigationItems;
