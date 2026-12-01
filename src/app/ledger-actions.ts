"use server";

import { loadAccountLedger, removeAccountTransaction, saveAccountTransaction } from "@/lib/supabase/ledger";

export async function readLedger() {
  return loadAccountLedger();
}

export async function saveTransaction(ownerId: string, input: unknown, id?: string) {
  return saveAccountTransaction(ownerId, input, id);
}

export async function deleteTransaction(ownerId: string, id: string) {
  return removeAccountTransaction(ownerId, id);
}
