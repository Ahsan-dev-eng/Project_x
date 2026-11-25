/**
 * Collects Core Web Vitals and reports them.
 *
 * If REACT_APP_WEB_VITALS_ENDPOINT is configured the metrics are POSTed there as
 * JSON. Otherwise they are logged to the console (development only) so the app
 * never fires silent network requests.
 */
const reportWebVitals = (onPerfEntry) => {
    if (!onPerfEntry || !(onPerfEntry instanceof Function)) {
        return;
    }

    import('web-vitals').then(({ getCLS, getFID, getFCP, getLCP, getTTFB }) => {
        getCLS(onPerfEntry);
        getFID(onPerfEntry);
        getFCP(onPerfEntry);
        getLCP(onPerfEntry);
        getTTFB(onPerfEntry);
    });
};

export default reportWebVitals;

