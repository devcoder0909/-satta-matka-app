import { z } from 'zod';

export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/\D/g, '').slice(-10))
  .refine((v) => /^[6-9][0-9]{9}$/.test(v) || /^[0-9]{10}$/.test(v), {
    message: 'Enter a valid 10-digit mobile number.',
  });

export const mpinSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{4}$/, 'MPIN must be exactly 4 digits.');

export const otpSchema = z
  .string()
  .trim()
  .regex(/^[0-9]{4,6}$/, 'Verification code must be 4-6 digits.');

export const signupRequestSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(80),
  mobile: phoneSchema,
  mpin: mpinSchema,
  referralCode: z.string().trim().max(32).optional(),
});

export const verifyOtpRequestSchema = z.object({
  mobile: phoneSchema,
  code: otpSchema,
  purpose: z.enum(['signup', 'reset_mpin']),
  newMpin: mpinSchema.optional(),
});

export const loginRequestSchema = z.object({
  mobile: phoneSchema,
  mpin: mpinSchema,
});

export const changeMpinSchema = z.object({
  currentMpin: mpinSchema,
  newMpin: mpinSchema,
});

export const placeBidItemSchema = z.object({
  id: z.string().regex(/^[A-Za-z0-9_-]{6,50}$/).optional(),
  digit: z.string().trim().min(1).max(20),
  amount: z.union([z.string(), z.number()]),
  session: z.enum(['OPEN', 'CLOSE']).optional(),
  gameType: z.string().trim().min(2).max(50).optional(),
});

export const placeBidRequestSchema = z.object({
  marketName: z.string().trim().min(2).max(100),
  session: z.enum(['OPEN', 'CLOSE']),
  gameType: z.string().trim().min(2).max(50),
  bids: z.array(placeBidItemSchema).min(1).max(100),
});

export const depositRequestSchema = z.object({
  amount: z.union([z.string(), z.number()]),
  utr: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6,35}$/, 'Enter a valid 6-35 character alphanumeric UTR.'),
  screenshotKey: z.string().trim().max(255).optional(),
});

export const withdrawRequestSchema = z.object({
  amount: z.union([z.string(), z.number()]),
  method: z.enum(['UPI', 'BANK']),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9_-]{16,80}$/),
  confirmed: z.literal(true),
  configVersion: z.string().min(8),
  destination: z.union([
    z.object({
      upiId: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{1,63}@[a-z][a-z0-9.-]{1,31}$/),
    }),
    z.object({
      holderName: z.string().trim().min(2).max(100),
      bankName: z.string().trim().min(2).max(80),
      accountNumber: z.string().trim().regex(/^[0-9]{9,18}$/),
      confirmAccountNumber: z.string().trim().regex(/^[0-9]{9,18}$/),
      ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
    }),
  ]),
});

export const declareResultSchema = z.object({
  marketName: z.string().trim().min(2).max(100),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  action: z.enum(['preview', 'live_open', 'publish', 'reset', 'correct_result']),
  openPanna: z.string().trim().regex(/^[0-9]{3}$/).optional().or(z.literal('')),
  jodi: z.string().trim().regex(/^[0-9*]{2}$/).optional().or(z.literal('')),
  closePanna: z.string().trim().regex(/^[0-9]{3}$/).optional().or(z.literal('')),
  reason: z.string().trim().max(500).optional(),
});
