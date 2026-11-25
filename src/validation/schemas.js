import { z } from 'zod';

const emailSchema = z
    .string()
    .min(1, 'Email is required')
    .email('Please enter a valid email address');

const phoneSchema = z
    .string()
    .min(1, 'Phone number is required')
    .regex(/^\+?\d{10,15}$/, 'Please enter a valid phone number (10-15 digits)');

export const registerSchema = z
    .object({
        name: z
            .string()
            .trim()
            .min(2, 'Name must be at least 2 characters')
            .max(80, 'Name must be at most 80 characters'),
        email: emailSchema,
        password: z
            .string()
            .min(8, 'Password must be at least 8 characters')
            .regex(/[A-Z]/, 'Password must contain an uppercase letter')
            .regex(/[a-z]/, 'Password must contain a lowercase letter')
            .regex(/\d/, 'Password must contain a number'),
        confirmPassword: z.string().min(1, 'Please confirm your password'),
    })
    .refine((data) => data.password === data.confirmPassword, {
        path: ['confirmPassword'],
        message: 'Passwords do not match',
    });

export const reviewSchema = z.object({
    name: z.string().trim().min(2, 'Name is required'),
    email: emailSchema,
    feedback: z
        .string()
        .trim()
        .min(10, 'Feedback must be at least 10 characters long')
        .max(1000, 'Feedback must be at most 1000 characters'),
    rating: z
        .number({ message: 'Please provide a rating' })
        .min(1, 'Please provide a rating')
        .max(5, 'Rating must be between 1 and 5'),
});

export const orderSchema = z.object({
    name: z.string().trim().min(2, 'Name is required'),
    email: emailSchema,
    phoneNumber: phoneSchema,
    address: z
        .string()
        .trim()
        .min(5, 'Please enter a valid address (minimum 5 characters)')
        .max(200, 'Address must be at most 200 characters'),
});

export const productSchema = z.object({
    medicine_name: z.string().trim().min(2, 'Medicine name is required'),
    composition: z.string().trim().optional().or(z.literal('')),
    uses: z.string().trim().optional().or(z.literal('')),
    image_url: z.union([z.literal(''), z.string().url('Please enter a valid image URL')]),
    excellent_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    average_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    poor_review_percent: z.coerce.number().min(0, 'Must be between 0 and 100').max(100, 'Must be between 0 and 100'),
    price: z.coerce.number().positive('Price must be greater than zero'),
    category: z.string().trim().min(1, 'Please select a category'),
}).refine(
    (data) =>
        data.excellent_review_percent + data.average_review_percent + data.poor_review_percent <= 100,
    {
        path: ['poor_review_percent'],
        message: 'Review percentages cannot sum to more than 100%',
    }
);

export const voucherSchema = z.object({
    code: z.string().trim().min(3, 'Please enter a valid voucher code'),
});

const schemas = {
    registerSchema,
    reviewSchema,
    orderSchema,
    productSchema,
    voucherSchema,
};

export default schemas;
