"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type {
  AuthUser,
  CustomerFilters,
  CustomerStatementResponse,
  CustomerSummary,
  DashboardSummaryResponse,
  LedgerTransactionDTO,
  PaymentMethod,
  ShopSettingsData,
  TransactionFilters,
  TransactionType,
} from "@/lib/types";

export const queryKeys = {
  authMe: ["auth", "me"] as const,
  settings: ["settings"] as const,
  dashboard: (period: number) => ["dashboard", period] as const,
  customers: (filters: CustomerFilters) => ["customers", filters] as const,
  customer: (id: string) => ["customer", id] as const,
  statement: (id: string, from?: string, to?: string) =>
    ["statement", id, from ?? "", to ?? ""] as const,
  transactions: (filters: TransactionFilters) => ["transactions", filters] as const,
};

function buildQuery(params: Record<string, string | number | undefined>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "" && v !== "all") {
      sp.set(k, String(v));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : "";
}

async function invalidateKeys(
  qc: ReturnType<typeof useQueryClient>,
  keys: readonly (readonly unknown[])[]
) {
  await Promise.all(
    keys.map((queryKey) =>
      qc.invalidateQueries({ queryKey, refetchType: "active" })
    )
  );
}

export function useAuthUser() {
  return useQuery({
    queryKey: queryKeys.authMe,
    queryFn: () => apiFetch<{ user: AuthUser }>("/api/auth/me"),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useShopSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => apiFetch<{ settings: ShopSettingsData }>("/api/settings"),
    staleTime: 5 * 60 * 1000,
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: Omit<ShopSettingsData, "id" | "updatedAt">) =>
      apiFetch<{ settings: ShopSettingsData }>("/api/settings", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (res) => {
      if (res?.settings) {
        qc.setQueryData(queryKeys.settings, { settings: res.settings });
      }
      await invalidateKeys(qc, [
        queryKeys.settings,
        ["dashboard"],
        ["statement"],
      ]);
    },
  });
}

export function useDashboard(periodDays = 30) {
  return useQuery({
    queryKey: queryKeys.dashboard(periodDays),
    queryFn: () =>
      apiFetch<DashboardSummaryResponse>(`/api/dashboard?period=${periodDays}`),
  });
}

export function useCustomers(filters: CustomerFilters = {}) {
  const qs = buildQuery({
    search: filters.search,
    status: filters.status,
    archive: filters.archive,
    minDue: filters.minDue,
    maxDue: filters.maxDue,
    sort: filters.sort,
  });
  return useQuery({
    queryKey: queryKeys.customers(filters),
    queryFn: () => apiFetch<{ customers: CustomerSummary[] }>(`/api/customers${qs}`),
  });
}

export function useCustomer(id: string) {
  return useQuery({
    queryKey: queryKeys.customer(id),
    queryFn: () => apiFetch<{ customer: CustomerSummary }>(`/api/customers/${id}`),
    enabled: Boolean(id),
  });
}

export function useCustomerStatement(id: string, from?: string, to?: string) {
  const qs = buildQuery({ from, to });
  return useQuery({
    queryKey: queryKeys.statement(id, from, to),
    queryFn: () =>
      apiFetch<CustomerStatementResponse>(`/api/customers/${id}/statement${qs}`),
    enabled: Boolean(id),
  });
}

export function useTransactions(filters: TransactionFilters = {}) {
  const qs = buildQuery({
    search: filters.search,
    type: filters.type,
    customerId: filters.customerId,
    from: filters.from,
    to: filters.to,
    paymentMethod: filters.paymentMethod,
    limit: filters.limit,
  });
  return useQuery({
    queryKey: queryKeys.transactions(filters),
    queryFn: () =>
      apiFetch<{ transactions: LedgerTransactionDTO[] }>(`/api/transactions${qs}`),
  });
}

export interface CustomerFormInput {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  creditLimit?: string | number | null;
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerFormInput) =>
      apiFetch<{ customer: CustomerSummary }>("/api/customers", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await invalidateKeys(qc, [["customers"], ["dashboard"]]);
    },
  });
}

export function useUpdateCustomer(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CustomerFormInput) =>
      apiFetch<{ customer: CustomerSummary }>(`/api/customers/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await invalidateKeys(qc, [
        ["customers"],
        queryKeys.customer(id),
        ["statement", id],
        ["dashboard"],
        ["transactions"],
      ]);
    },
  });
}

export function useArchiveCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string | null }) =>
      apiFetch<{ customer: CustomerSummary }>(`/api/customers/${id}/archive`, {
        method: "POST",
        body: JSON.stringify({ reason: reason ?? null }),
      }),
    onSuccess: async (_data, vars) => {
      await invalidateKeys(qc, [
        ["customers"],
        queryKeys.customer(vars.id),
        ["statement", vars.id],
        ["dashboard"],
        ["transactions"],
      ]);
    },
  });
}

export function useRestoreCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ customer: CustomerSummary }>(`/api/customers/${id}/restore`, {
        method: "POST",
      }),
    onSuccess: async (_data, id) => {
      await invalidateKeys(qc, [
        ["customers"],
        queryKeys.customer(id),
        ["statement", id],
        ["dashboard"],
        ["transactions"],
      ]);
    },
  });
}

export interface TransactionFormInput {
  customerId: string;
  type: TransactionType;
  amount?: number;
  transactionDate: string;
  invoiceNumber?: string | null;
  paymentMethod?: PaymentMethod | null;
  notes?: string | null;
  items?: {
    medicineName: string;
    quantity: number;
    unitPrice: number;
  }[];
}

export function useCreateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: TransactionFormInput) =>
      apiFetch<{ transaction: LedgerTransactionDTO }>("/api/transactions", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: async (_data, vars) => {
      await invalidateKeys(qc, [
        ["transactions"],
        ["customers"],
        queryKeys.customer(vars.customerId),
        ["statement", vars.customerId],
        ["dashboard"],
      ]);
    },
  });
}

export function useUpdateTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: Partial<TransactionFormInput>;
    }) =>
      apiFetch<{ transaction: LedgerTransactionDTO }>(`/api/transactions/${id}`, {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await invalidateKeys(qc, [
        ["transactions"],
        ["customers"],
        ["customer"],
        ["statement"],
        ["dashboard"],
      ]);
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: async () => {
      await invalidateKeys(qc, [
        ["transactions"],
        ["customers"],
        ["customer"],
        ["statement"],
        ["dashboard"],
      ]);
    },
  });
}
