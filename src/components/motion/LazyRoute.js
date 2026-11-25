import React, { Suspense } from 'react';
import PageLoader from '../ui/PageLoader';

/**
 * Wraps a lazily-loaded route in a Suspense boundary.
 * The boundary sits inside the animated route so the outgoing page can finish
 * its exit transition before the incoming chunk resolves.
 */
const LazyRoute = ({ children, rows }) => (
    <Suspense fallback={<PageLoader rows={rows} />}>
        {children}
    </Suspense>
);

export default LazyRoute;
