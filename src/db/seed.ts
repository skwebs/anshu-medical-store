import { eq } from "drizzle-orm";
import { getDb, isDatabaseConfigured } from "./index";
import {
  users,
  shopSettings,
  customers,
  ledgerTransactions,
  creditSaleItems,
} from "./schema";
import { hashPassword } from "../lib/auth";
import { subDays, format } from "date-fns";

function daysAgo(n: number): string {
  return format(subDays(new Date(), n), "yyyy-MM-dd");
}

async function seed() {
  if (!isDatabaseConfigured()) {
    console.error(
      "DATABASE_URL is missing. Copy .env.example to .env.local and add your NeonDB URL first."
    );
    process.exit(1);
  }

  const db = getDb();

  // 1. Default Shop Settings
  await db
    .insert(shopSettings)
    .values({
      id: "default",
      shopName: "Anshu Medical Store",
      tagline: "Quality Medicines & Healthcare Essentials",
      phone: "+91 98765 43210",
      email: "care@anshumedical.in",
      address: "Main Market Road, Near City Hospital",
      gstNumber: "09ABCDE1234F1Z5",
      dlNumber: "DL-UP-20B-114209",
      upiId: "anshumedical@upi",
    })
    .onConflictDoNothing();

  // 2. Owner account
  const ownerEmail = (process.env.SEED_OWNER_EMAIL ?? "admin@anshumedical.local").toLowerCase();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD ?? "ChangeMe@123";
  const ownerName = process.env.SEED_OWNER_NAME ?? "Anshu Owner";

  let existingOwner = await db
    .select()
    .from(users)
    .where(eq(users.email, ownerEmail))
    .limit(1);

  if (existingOwner.length === 0) {
    existingOwner = await db
      .insert(users)
      .values({
        name: ownerName,
        email: ownerEmail,
        passwordHash: hashPassword(ownerPassword),
        role: "owner",
      })
      .returning();
    console.log(`Created owner account: ${ownerEmail}`);
  } else {
    console.log(`Owner account already exists: ${ownerEmail}`);
  }

  const ownerId = existingOwner[0].id;

  // 3. Seed sample customers only when customers table is empty
  const existingCustomers = await db.select({ id: customers.id }).from(customers).limit(1);
  if (existingCustomers.length > 0) {
    console.log("Customers already exist — skipping sample ledger seed.");
    return;
  }

  const sampleCustomers = [
    {
      name: "Rajesh Sharma",
      phone: "9810011223",
      email: "rajesh.sharma@example.com",
      address: "House 14, Shastri Nagar",
      notes: "Monthly BP & Diabetes prescription",
      creditLimit: "5000.00",
    },
    {
      name: "Priya Verma",
      phone: "9820033445",
      email: "priya.verma@example.com",
      address: "Flat 302, Green Park Residency",
      notes: "Pediatric medicines & vitamins",
      creditLimit: "3000.00",
    },
    {
      name: "Mahesh Gupta",
      phone: "9899055667",
      email: "",
      address: "Shop 4, Sabzi Mandi Chowk",
      notes: "Walk-in regular customer",
      creditLimit: "4000.00",
    },
    {
      name: "Sunita Devi",
      phone: "9711077889",
      email: "sunita.devi@example.com",
      address: "Near Durga Mandir, Civil Lines",
      notes: "Senior citizen monthly refills",
      creditLimit: "6000.00",
    },
    {
      name: "Amit Kumar",
      phone: "9650099001",
      email: "amit.kumar@example.com",
      address: "Lane 7, Patel Colony",
      notes: "First aid & seasonal medicines",
      creditLimit: "2500.00",
    },
  ];

  const inserted = await db.insert(customers).values(sampleCustomers).returning();
  const [rajesh, priya, mahesh, sunita, amit] = inserted;

  const insertCreditSale = async (data: {
    customerId: string;
    date: string;
    invoice: string;
    notes: string;
    items: { medicineName: string; quantity: number; unitPrice: number }[];
  }) => {
    const total = data.items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const [tx] = await db
      .insert(ledgerTransactions)
      .values({
        customerId: data.customerId,
        type: "CREDIT_SALE",
        amount: total.toFixed(2),
        transactionDate: data.date,
        invoiceNumber: data.invoice,
        notes: data.notes,
        createdBy: ownerId,
      })
      .returning();

    await db.insert(creditSaleItems).values(
      data.items.map((item) => ({
        transactionId: tx.id,
        medicineName: item.medicineName,
        quantity: item.quantity.toFixed(2),
        unitPrice: item.unitPrice.toFixed(2),
        lineTotal: (item.quantity * item.unitPrice).toFixed(2),
      }))
    );
  };

  const insertPayment = async (data: {
    customerId: string;
    date: string;
    amount: number;
    method: "CASH" | "UPI" | "CARD" | "BANK_TRANSFER" | "OTHER";
    notes: string;
  }) => {
    await db.insert(ledgerTransactions).values({
      customerId: data.customerId,
      type: "PAYMENT",
      amount: data.amount.toFixed(2),
      transactionDate: data.date,
      paymentMethod: data.method,
      notes: data.notes,
      createdBy: ownerId,
    });
  };

  await insertCreditSale({
    customerId: rajesh.id,
    date: daysAgo(18),
    invoice: "AMS-2026-101",
    notes: "Monthly diabetic & cardiac pack",
    items: [
      { medicineName: "Telma 40mg (Strip of 15)", quantity: 2, unitPrice: 245 },
      { medicineName: "Glycomet GP2 (Strip of 15)", quantity: 3, unitPrice: 185 },
      { medicineName: "Ecosprin 75mg", quantity: 2, unitPrice: 12 },
    ],
  });
  await insertPayment({
    customerId: rajesh.id,
    date: daysAgo(10),
    amount: 500,
    method: "UPI",
    notes: "Partial payment via GPay",
  });
  await insertCreditSale({
    customerId: rajesh.id,
    date: daysAgo(2),
    invoice: "AMS-2026-118",
    notes: "Glucometer strips refill",
    items: [{ medicineName: "Accu-Chek Active Strips (50s)", quantity: 1, unitPrice: 980 }],
  });

  await insertCreditSale({
    customerId: priya.id,
    date: daysAgo(12),
    invoice: "AMS-2026-105",
    notes: "Kids cold & immunity medicines",
    items: [
      { medicineName: "Calpol 250mg Suspension", quantity: 1, unitPrice: 65 },
      { medicineName: "Montair LC Kid Syrup", quantity: 1, unitPrice: 145 },
      { medicineName: "Zincovit Drops", quantity: 2, unitPrice: 95 },
    ],
  });
  await insertPayment({
    customerId: priya.id,
    date: daysAgo(5),
    amount: 400,
    method: "UPI",
    notes: "Settled full bill",
  });

  await insertCreditSale({
    customerId: mahesh.id,
    date: daysAgo(25),
    invoice: "AMS-2026-092",
    notes: "Joint pain & OTC",
    items: [
      { medicineName: "Volini Gel 75g", quantity: 2, unitPrice: 225 },
      { medicineName: "Shelcal 500mg", quantity: 4, unitPrice: 142 },
      { medicineName: "Pan D Capsule", quantity: 2, unitPrice: 199 },
    ],
  });
  await insertCreditSale({
    customerId: mahesh.id,
    date: daysAgo(7),
    invoice: "AMS-2026-112",
    notes: "Blood pressure check & refill",
    items: [{ medicineName: "Amlokind 5mg", quantity: 4, unitPrice: 42 }],
  });
  await insertPayment({
    customerId: mahesh.id,
    date: daysAgo(6),
    amount: 600,
    method: "CASH",
    notes: "Cash at counter",
  });

  await insertCreditSale({
    customerId: sunita.id,
    date: daysAgo(14),
    invoice: "AMS-2026-103",
    notes: "Eye drops & thyroid refill",
    items: [
      { medicineName: "Thyronorm 50mcg", quantity: 2, unitPrice: 215 },
      { medicineName: "Refresh Tears 10ml", quantity: 3, unitPrice: 175 },
      { medicineName: "Neurobion Forte", quantity: 5, unitPrice: 44 },
    ],
  });
  await insertPayment({
    customerId: sunita.id,
    date: daysAgo(1),
    amount: 500,
    method: "CASH",
    notes: "Part payment",
  });

  await insertCreditSale({
    customerId: amit.id,
    date: daysAgo(4),
    invoice: "AMS-2026-115",
    notes: "Fever & antibiotic course",
    items: [
      { medicineName: "Dolo 650mg", quantity: 2, unitPrice: 34 },
      { medicineName: "Augmentin 625 Duo", quantity: 1, unitPrice: 204 },
      { medicineName: "ORS Electral Sachet", quantity: 5, unitPrice: 24 },
    ],
  });

  console.log("Seeded 5 sample customers and ledger entries successfully.");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
