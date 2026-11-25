import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import {
    Container,
    Typography,
    Button,
    CircularProgress,
    Alert,
    Box,
    GridLegacy as Grid,
    Card,
    CardContent,
    Chip,
} from '@mui/material';
import { Description as InvoiceIcon, CreditCard, Delete as DeleteIcon } from '@mui/icons-material';
import swal from '../../../services/notification';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import useAuth from '../../../Hooks/useAuth';
import Footer from '../../Shared/Footer/Footer';
import api from '../../../services/api';
import endpoints from '../../../services/endpoints';
import { payForOrder } from '../../../services/payments';

const Orders = () => {
    const { user, token, isLoading: authLoading, authError } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [ordersInfo, setOrdersInfo] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const fetchOrders = useCallback(async () => {
        if (!user?.email || !token) {
            setError('User not authenticated. Please log in.');
            setLoading(false);
            return;
        }
        setLoading(true);
        try {
            const response = await api.get(endpoints.ordersByUser(user.email));
            console.log('API Response:', response.data);
            const orders = Array.isArray(response.data) ? response.data : [];
            orders.forEach((order, index) => {
                console.log(`Order ${index + 1}:`, {
                    id: order._id,
                    email: order.email,
                    name: order.name,
                    status: order.status,
                    items: order.items,
                    total_price: order.total_price,
                });
            });
            setOrdersInfo(orders);
            setError('');
        } catch (err) {
            console.error('Error fetching orders:', err);
            setError(
                err.response?.status === 404
                    ? 'No orders found for this user'
                    : err.response?.data?.error || 'Failed to load orders'
            );
            setOrdersInfo([]);
        } finally {
            setLoading(false);
        }
    }, [user?.email, token]);

    useEffect(() => {
        if (!authLoading && user?.email && token) {
            fetchOrders();
        }
    }, [authLoading, user?.email, token, fetchOrders]);

    const handleCancelNow = useCallback(
        async (id, status) => {
            if (status === 'Paid' || status === 'Shipped') {
                await swal.fire({
                    title: 'Cannot Cancel!',
                    text: `Cannot cancel a ${status} order.`,
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
                return;
            }

            const result = await swal.fire({
                title: 'Are you sure?',
                text: "You won't be able to revert this!",
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Yes, delete it!',
                background: '#f0fff4',
                iconColor: '#d33',
            });

            if (result.isConfirmed) {
                try {
                    const response = await api.delete(endpoints.orderById(id));
                    console.log('Delete Response:', response.data);
                    await swal.fire({
                        title: 'Cancelled!',
                        text: 'Your order has been cancelled.',
                        icon: 'success',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#2e7d32',
                    });
                    setOrdersInfo(ordersInfo.filter((order) => order._id !== id));
                } catch (err) {
                    console.error('Error cancelling order:', err);
                    await swal.fire({
                        title: 'Error!',
                        text: err.response?.status === 404
                            ? 'Order not found'
                            : err.response?.data?.error || 'Failed to cancel the order',
                        icon: 'error',
                        timer: 3000,
                        showConfirmButton: false,
                        toast: true,
                        position: 'top-end',
                        background: '#f0fff4',
                        iconColor: '#d33',
                    });
                }
            }
        },
        [ordersInfo]
    );

    const handleMakePayment = useCallback(
        async (orderId) => {
            const order = ordersInfo.find((item) => item._id === orderId);
            if (!order) {
                await swal.fire({
                    title: 'Error!',
                    text: 'Order not found. Please refresh and try again.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
                return;
            }

            const result = await swal.fire({
                title: 'Proceed to Payment?',
                text: `Pay $${Number(order.total_price).toFixed(2)} for order ${orderId}?`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#3085d6',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Yes, pay!',
                background: '#f0fff4',
                iconColor: '#1976d2',
            });

            if (!result.isConfirmed) return;

            try {
                await payForOrder(order, user.email);
                setOrdersInfo((currentOrders) => currentOrders.map((item) => (
                    item._id === orderId ? { ...item, status: 'Paid' } : item
                )));
                await swal.fire({
                    title: 'Payment Successful!',
                    text: `Payment for order ${orderId} was processed successfully.`,
                    icon: 'success',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#2e7d32',
                });
            } catch (err) {
                console.error('Error paying for order:', err);
                await swal.fire({
                    title: 'Payment Failed',
                    text: err.response?.data?.error || err.message || 'Failed to process payment.',
                    icon: 'error',
                    timer: 3000,
                    showConfirmButton: false,
                    toast: true,
                    position: 'top-end',
                    background: '#f0fff4',
                    iconColor: '#d33',
                });
            }
        },
        [ordersInfo, user.email]
    );

    const generatePDF = (order, logoBase64 = null) => {
  if (!order) {
    console.error("Cannot generate PDF: No order data");
    return null;
  }

  const doc = new jsPDF();
  const margin = 20;
  const pageWidth = doc.internal.pageSize.width;
  const pageHeight = doc.internal.pageSize.height;

  // ==== WATERMARK LOGO ====
  if (logoBase64) {
    doc.addImage(
      logoBase64,
      "PNG",
      pageWidth / 2 - 50,
      pageHeight / 2 - 50,
      100,
      100,
      "",
      "FAST",
      45 // rotation angle
    );
    doc.setTextColor(255, 255, 255);
    doc.setFillColor(255, 255, 255);
    doc.setGState(new doc.GState({ opacity: 0.1 })); // make it faint
  }

  // ==== HEADER BACKGROUND ====
  doc.setGState(new doc.GState({ opacity: 1 }));
  doc.setFillColor(25, 118, 210); // MediMart Blue
  doc.rect(0, 0, pageWidth, 45, "F");

  // ==== BRANDING ====
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("MediMart Invoice", margin, 20);

  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("MediMart Pharmacy", margin, 30);
  doc.text("123 Health St, Wellness City", margin, 36);
  doc.text("support@medimart.com", margin, 42);

  // ==== LOGO (Top Right) ====
  if (logoBase64) {
    doc.addImage(logoBase64, "PNG", pageWidth - 55, 12, 40, 20);
  } else {
    doc.setDrawColor(255, 255, 255);
    doc.setLineWidth(0.6);
    doc.rect(pageWidth - 55, 12, 40, 20);
    doc.text("LOGO", pageWidth - 35, 25, { align: "center" });
  }

  // ==== STATUS SEAL ====
  if (order.status === "Paid") {
    doc.setFillColor(200, 255, 200);
    doc.setTextColor(0, 128, 0);
    doc.roundedRect(pageWidth - 55, 38, 40, 12, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.text("PAID", pageWidth - 35, 47, { align: "center" });
  }

  // Reset text color
  doc.setTextColor(0, 0, 0);

  // ==== CUSTOMER DETAILS ====
  let y = 60;
  doc.setFontSize(13);
  doc.setFont("helvetica", "bold");
  doc.text("Customer Details", margin, y);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  y += 8;
  doc.text(`Invoice for: ${order.name || "User"}`, margin, y);
  doc.text(`Email: ${order.email || "N/A"}`, margin, (y += 7));
  doc.text(`Order ID: ${order._id}`, margin, (y += 7));
  doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, (y += 7));

  // ==== ORDER DETAILS TABLE ====
  y += 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Order Details", margin, y);

  const tableData = (order.items || []).map((item, index) => [
    index + 1,
    item.medicineName || "N/A",
    item.quantity || 1,
    `$${item.price?.toFixed(2) || "0.00"}`,
    `$${(item.price * item.quantity).toFixed(2) || "0.00"}`,
  ]);

  autoTable(doc, {
    startY: y + 5,
    head: [["#", "Item", "Qty", "Price", "Total"]],
    body: tableData.length
      ? tableData
      : [["", "No items found", "", "", ""]],
    theme: "striped",
    styles: {
      font: "helvetica",
      fontSize: 10,
      textColor: [40, 40, 40],
      lineColor: [200, 200, 200],
      lineWidth: 0.1,
    },
    headStyles: {
      fillColor: [25, 118, 210],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [245, 248, 255] },
    columnStyles: {
      0: { cellWidth: 10 },
      1: { cellWidth: 80 },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 30, halign: "right" },
      4: { cellWidth: 30, halign: "right" },
    },
  });

  // ==== SUMMARY ====
  let finalY = doc.lastAutoTable.finalY + 10;
  const originalTotal =
    order.items?.reduce(
      (sum, item) => sum + (item.price || 0) * (item.quantity || 1),
      0
    ) || 0;
  const discount = originalTotal - (order.total_price || 0);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Summary", margin, finalY);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  finalY += 8;
  doc.text(`Subtotal: $${originalTotal.toFixed(2)}`, margin, finalY);
  if (discount > 0) {
    doc.setTextColor(0, 128, 0);
    doc.text(`Discount: -$${discount.toFixed(2)}`, margin, (finalY += 7));
    doc.setTextColor(0, 0, 0);
  }
  doc.setFont("helvetica", "bold");
  doc.text(
    `Total: $${order.total_price?.toFixed(2) || "0.00"}`,
    margin,
    (finalY += 7)
  );

  // ==== SHIPPING DETAILS ====
  finalY += 15;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Shipping Details", margin, finalY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  finalY += 8;
  doc.text(`Address: ${order.address || "N/A"}`, margin, finalY);
  doc.text(`Phone: ${order.phoneNumber || "N/A"}`, margin, (finalY += 7));
  doc.text(`Status: ${order.status || "N/A"}`, margin, (finalY += 7));

  // ==== FOOTER ====
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  doc.text("Generated by MediMart", margin, 280);
  doc.text("Thank you for trusting MediMart Pharmacy!", margin, 285);

  return doc;
};

    const generateInvoice = (order) => {
        if (!order) {
            console.error('Cannot generate invoice: No order data');
            swal.fire({
                title: 'Error!',
                text: 'Invalid order data.',
                icon: 'error',
                timer: 3000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#d33',
            });
            return;
        }

        // Generate and download PDF directly
        const doc = generatePDF(order);
        if (doc) {
            doc.save(`MediMart_Invoice_${order._id}.pdf`);
            swal.fire({
                title: 'Invoice Generated!',
                text: 'Your invoice has been downloaded.',
                icon: 'success',
                timer: 2000,
                showConfirmButton: false,
                toast: true,
                position: 'top-end',
                background: '#f0fff4',
                iconColor: '#2e7d32',
            });
        }
    };

    if (authLoading || loading) {
        return (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh' }}>
                <CircularProgress color="primary" size={60} />
                <Typography sx={{ ml: 2, color: 'text.secondary' }}>
                    {authLoading ? 'Authenticating...' : 'Loading orders...'}
                </Typography>
            </Box>
        );
    }

    if (!user?.email || !token || authError) {
        console.log('Redirecting to /login from /orders, user:', user?.email, 'token:', !!token, 'authError:', authError);
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    if (error) {
        return (
            <Container sx={{ my: 8, py: 4, maxWidth: 'sm' }}>
                <Alert severity="error" sx={{ borderRadius: 2, boxShadow: '0 2px 8px rgba(0,0,0,0.1)', maxWidth: '800px', mx: 'auto' }}>
                    {error}
                </Alert>
                <Box sx={{ mt: 2, textAlign: 'center' }}>
                    <Button
                        variant="contained"
                        color="primary"
                        onClick={() => navigate('/explore')}
                        sx={{
                            px: 4,
                            borderRadius: 2,
                            mr: 2,
                            '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                            transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                        }}
                    >
                        Explore Medicines
                    </Button>
                    <Button
                        variant="contained"
                        color="success"
                        startIcon={<CreditCard />}
                        onClick={() => navigate('/dashboard/makepayment')}
                        sx={{
                            px: 3,
                            borderRadius: 2,
                            '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                            transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                        }}
                    >
                        Make Payment
                    </Button>
                </Box>
                <Footer />
            </Container>
        );
    }

    return (
        <>
            <Container sx={{ my: 8, py: 4, maxWidth: 'lg' }}>
                <Box
                    sx={{
                        p: 4,
                        borderRadius: 3,
                        boxShadow: '0 6px 20px rgba(0, 0, 0, 0.1)',
                        bgcolor: 'background.paper',
                        mb: 4,
                        background: 'linear-gradient(135deg, #ffffff, #f5f7fa)',
                        maxWidth: '800px',
                        mx: 'auto',
                    }}
                >
                    <Typography
                        variant="h4"
                        sx={{
                            mb: 2,
                            fontWeight: 700,
                            background: 'linear-gradient(45deg, #1976d2, #21cbf3)',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            textAlign: 'center',
                        }}
                    >
                        Your Orders ({ordersInfo.length})
                    </Typography>
                    <Typography
                        variant="subtitle1"
                        sx={{ color: 'text.secondary', textAlign: 'center', mb: 4 }}
                    >
                        View your orders, generate invoices, or manage payments
                    </Typography>
                </Box>
                {ordersInfo.length === 0 ? (
                    <Box
                        sx={{
                            p: 4,
                            borderRadius: 3,
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                            bgcolor: 'background.paper',
                            textAlign: 'center',
                            maxWidth: '800px',
                            mx: 'auto',
                        }}
                    >
                        <Typography variant="h6" color="text.secondary">
                            No orders found.
                        </Typography>
                        <Button
                            variant="contained"
                            color="primary"
                            onClick={() => navigate('/explore')}
                            sx={{
                                mt: 2,
                                px: 4,
                                borderRadius: 2,
                                mr: 2,
                                '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                            }}
                        >
                            Explore Medicines
                        </Button>
                        <Button
                            variant="contained"
                            color="success"
                            startIcon={<CreditCard />}
                            onClick={() => navigate('/dashboard/makepayment')}
                            sx={{
                                mt: 2,
                                px: 3,
                                borderRadius: 2,
                                '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                                transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                            }}
                        >
                            Make Payment
                        </Button>
                    </Box>
                ) : (
                    <Grid container spacing={3} sx={{ justifyContent: 'center' }}>
                        {ordersInfo.map((order) => (
                            <Grid item xs={12} sm={6} md={4} key={order._id}>
                                <Card
                                    sx={{
                                        borderRadius: 3,
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                                        transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                        '&:hover': {
                                            transform: 'translateY(-4px)',
                                            boxShadow: '0 8px 24px rgba(0,0,0,0.15)',
                                        },
                                        background: 'linear-gradient(135deg, #ffffff, #f9fbfc)',
                                        maxWidth: '400px',
                                        mx: 'auto',
                                    }}
                                >
                                    <CardContent sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                        <Typography variant="h6" sx={{ fontWeight: 600 }}>
                                            Order for {order.name || 'Unknown User'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Email: {order.email || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Address: {order.address || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2" color="text.secondary">
                                            Phone: {order.phoneNumber || 'N/A'}
                                        </Typography>
                                        <Typography variant="body2">
                                            Status:{' '}
                                            <Chip
                                                label={order.status || 'Pending'}
                                                color={
                                                    order.status === 'Paid'
                                                        ? 'primary'
                                                        : order.status === 'Shipped'
                                                        ? 'success'
                                                        : 'warning'
                                                }
                                                size="small"
                                                sx={{ fontWeight: 500 }}
                                            />
                                        </Typography>
                                        <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1 }}>
                                            Items:
                                        </Typography>
                                        {(order.items || []).length > 0 ? (
                                            order.items.map((item, index) => (
                                                <Box key={index} sx={{ pl: 2 }}>
                                                    <Typography variant="body2">
                                                        - {item.medicineName || 'Unknown Medicine'} (Qty: {item.quantity || 0}, Price: ${item.price?.toFixed(2) || '0.00'})
                                                    </Typography>
                                                </Box>
                                            ))
                                        ) : (
                                            <Typography variant="body2" color="text.secondary">
                                                No items found
                                            </Typography>
                                        )}
                                        <Typography variant="subtitle1" sx={{ fontWeight: 600, mt: 1 }}>
                                            Total Price: ${order.total_price?.toFixed(2) || '0.00'}
                                        </Typography>
                                        <Box sx={{ mt: 2, display: 'flex', gap: 2, flexWrap: 'wrap', justifyContent: 'center' }}>
                                            <Button
                                                onClick={() => generateInvoice(order)}
                                                variant="contained"
                                                color="success"
                                                size="small"
                                                startIcon={<InvoiceIcon />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                            >
                                                Generate Invoice
                                            </Button>
                                            <Button
                                                onClick={() => handleMakePayment(order._id)}
                                                variant="contained"
                                                color="primary"
                                                size="small"
                                                disabled={order.status === 'Paid' || order.status === 'Shipped'}
                                                startIcon={<CreditCard />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                            >
                                                Make Payment
                                            </Button>
                                            <Button
                                                onClick={() => handleCancelNow(order._id, order.status)}
                                                variant="contained"
                                                color="error"
                                                size="small"
                                                disabled={order.status === 'Paid' || order.status === 'Shipped'}
                                                startIcon={<DeleteIcon />}
                                                sx={{
                                                    px: 3,
                                                    borderRadius: 2,
                                                    '&:hover': { transform: 'scale(1.05)', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' },
                                                    transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                                                }}
                                            >
                                                Cancel Order
                                            </Button>
                                        </Box>
                                    </CardContent>
                                </Card>
                            </Grid>
                        ))}
                    </Grid>
                )}
            </Container>
            <Footer />
        </>
    );
};

export default Orders;