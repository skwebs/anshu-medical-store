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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.settings });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["statement"] });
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: queryKeys.customer(id) });
      qc.invalidateQueries({ queryKey: ["statement", id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
    },
  });
}

export function useDeleteCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/customers/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["transactions"] });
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
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: queryKeys.customer(vars.customerId) });
      qc.invalidateQueries({ queryKey: ["statement", vars.customerId] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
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
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer"] });
      qc.invalidateQueries({ queryKey: ["statement"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}

export function useDeleteTransaction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/transactions/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["transactions"] });
      qc.invalidateQueries({ queryKey: ["customers"] });
      qc.invalidateQueries({ queryKey: ["customer"] });
      qc.invalidateQueries({ queryKey: ["statement"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
