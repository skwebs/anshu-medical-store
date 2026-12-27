import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

export const setupOwnerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
  shopName: z.string().trim().min(2).max(160).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(128),
});

const optionalString = z
  .string()
  .trim()
  .max(500)
  .optional()
  .nullable()
  .transform((val) => {
    if (!val || val.trim() === "") return null;
    return val.trim();
  });

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Customer name is required")
    .max(140, "Name is too long"),
  phone: z
    .string()
    .trim()
    .max(24)
    .optional()
    .nullable()
    .refine(
      (val) => {
        if (!val || val === "") return true;
        const digits = val.replace(/\D/g, "");
        return digits.length >= 7 && digits.length <= 15;
      },
      { message: "Enter a valid contact number (7–15 digits)" }
    )
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .nullable()
    .refine(
      (val) => !val || val === "" || z.string().email().safeParse(val).success,
      { message: "Enter a valid email address" }
    )
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  address: optionalString,
  notes: optionalString,
  creditLimit: z
    .union([z.number(), z.string(), z.null()])
    .optional()
    .transform((val) => {
      if (val === null || val === undefined || val === "") return null;
      const num = Number(val);
      return Number.isFinite(num) && num >= 0 ? Math.round(num * 100) / 100 : NaN;
    })
    .refine((val) => val === null || !Number.isNaN(val), {
      message: "Credit limit must be a positive number",
    }),
});

export const archiveCustomerSchema = z.object({
  reason: z
    .string()
    .trim()
    .max(300, "Reason is too long")
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
});

export const saleItemSchema = z.object({
  medicineName: z.string().trim().min(1, "Item name is required").max(200),
  quantity: z.coerce
    .number()
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(100000),
  unitPrice: z.coerce
    .number()
    .min(0, "Rate cannot be negative")
    .max(10000000),
});

export const createTransactionSchema = z
  .object({
    customerId: z.string().uuid("Select a valid customer"),
    type: z.enum(["CREDIT_SALE", "PAYMENT"]),
    amount: z.coerce
      .number()
      .positive("Amount must be greater than ₹0")
      .max(100000000)
      .optional(),
    transactionDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format"),
    invoiceNumber: z
      .string()
      .trim()
      .max(80)
      .optional()
      .nullable()
      .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
    paymentMethod: z
      .enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "OTHER"])
      .optional()
      .nullable(),
    notes: optionalString,
    items: z.array(saleItemSchema).max(100).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "CREDIT_SALE") {
      const hasItems = data.items && data.items.length > 0;
      const hasAmount = typeof data.amount === "number" && data.amount > 0;
      if (!hasItems && !hasAmount) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a bill amount or add at least one medicine item",
          path: ["amount"],
        });
      }
    } else if (data.type === "PAYMENT") {
      if (!data.amount || data.amount <= 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Enter a payment amount greater than ₹0",
          path: ["amount"],
        });
      }
    }
  });

export const updateTransactionSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than ₹0").optional(),
  transactionDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
    .optional(),
  invoiceNumber: z
    .string()
    .trim()
    .max(80)
    .optional()
    .nullable()
    .transform((val) => (val && val.trim() !== "" ? val.trim() : null)),
  paymentMethod: z
    .enum(["CASH", "UPI", "CARD", "BANK_TRANSFER", "OTHER"])
    .optional()
    .nullable(),
  notes: optionalString,
  items: z.array(saleItemSchema).max(100).optional(),
});

export const shopSettingsSchema = z.object({
  shopName: z.string().trim().min(2, "Shop name is required").max(160),
  tagline: z.string().trim().max(200).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .default("")
    .refine(
      (val) => !val || z.string().email().safeParse(val).success,
      "Enter a valid shop email"
    ),
  address: z.string().trim().max(400).optional().default(""),
  gstNumber: z.string().trim().max(40).optional().default(""),
  dlNumber: z.string().trim().max(80).optional().default(""),
  upiId: z.string().trim().max(120).optional().default(""),
});

export const DEFAULT_SHOP_SETTINGS = {
  id: "default",
  shopName: "Anshu Medical Store",
  tagline: "Quality Medicines & Healthcare Essentials",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  dlNumber: "",
  upiId: "",
};
