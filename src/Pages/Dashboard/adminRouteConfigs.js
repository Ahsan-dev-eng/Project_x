import React from 'react';
import AdminRoute from '../Shared/AdminRoute/AdminRoute';
import ManageOrders from './AdminPanel/ManageOrders/ManageOrders';
import MakeAdmin from './AdminPanel/MakeAdmin/MakeAdmin';
import AddProducts from './AdminPanel/AddProducts/AddProducts';
import ManageProducts from './AdminPanel/ManageProducts/ManageProducts';
import ManageInventory from './AdminPanel/ManageInventory/ManageInventory';
import ManageAppointments from './AdminPanel/ManageAppointments/ManageAppointments';
import ManageDoctors from './AdminPanel/ManageDoctors/ManageDoctors';
import ManageDoctorDetails from './AdminPanel/ManageDoctors/ManageDoctorDetails';

/**
 * The Admin feature routes of the dashboard.
 *
 * Every entry keeps the EXACT `AdminRoute` guard it had in the dashboard
 * route tree, so a non-admin account is still refused by the shared guard
 * and is redirected to the public home page.
 *
 * The paths are relative to the `/dashboard/*` parent route declared in
 * `src/App.js`, so `path: 'manageorders'` matches `/dashboard/manageorders`
 * and `path: 'managedoctors/:id'` matches `/dashboard/managedoctors/:id`.
 */
export const adminRouteConfigs = [
    { path: 'makeadmin', element: <AdminRoute><MakeAdmin /></AdminRoute> },
    { path: 'manageorders', element: <AdminRoute><ManageOrders /></AdminRoute> },
    { path: 'addproducts', element: <AdminRoute><AddProducts /></AdminRoute> },
    { path: 'manageproducts', element: <AdminRoute><ManageProducts /></AdminRoute> },
    { path: 'manageinventory', element: <AdminRoute><ManageInventory /></AdminRoute> },
    {
        path: 'manageappointments',
        element: <AdminRoute><ManageAppointments /></AdminRoute>,
    },
    { path: 'managedoctors', element: <AdminRoute><ManageDoctors /></AdminRoute> },
    {
        path: 'managedoctors/:id',
        element: <AdminRoute><ManageDoctorDetails /></AdminRoute>,
    },
];

export default adminRouteConfigs;