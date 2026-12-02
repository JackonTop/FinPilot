import "server-only";
import { createSupabaseServerClient } from "./server";
import { validateTransaction, type Result, type Transaction, type TransactionInput } from "@/lib/finance/transactions";

type ServerClient = NonNullable<Awaited<ReturnType<typeof createSupabaseServerClient>>>;
const fields = "id, direction, amount_vnd, occurred_on, category, description, forecast_frequency, is_opening_balance";
const authMessage = "Phiên đăng nhập không khả dụng. Vui lòng đăng nhập lại.";
const readMessage = "Không tải được sổ giao dịch. Vui lòng thử lại.";
const writeMessage = "Không lưu được thay đổi. Vui lòng thử lại.";
const missingMessage = "Giao dịch không còn khả dụng.";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = {
  id: string;
  direction: string;
  amount_vnd: number;
  occurred_on: string;
  category: string;
  description: string;
  forecast_frequency: string | null;
  is_opening_balance: boolean;
};

function fromRow(row: Row): Transaction {
  const values = validateTransaction({
    direction: row.direction, amountVnd: row.amount_vnd, date: row.occurred_on,
    category: row.category, description: row.description,
    frequency:row.forecast_frequency, openingBalance:row.is_opening_balance?true:undefined,
  });
  if (!values.ok || !uuid.test(row.id)) throw new Error("Invalid ledger row");
  return { ...values.data, id: row.id };
}

function toRow(input: TransactionInput) {
  return {
    direction: input.direction, amount_vnd: input.amountVnd, occurred_on: input.date,
    category: input.category, description: input.description,
    forecast_frequency:input.frequency??null, is_opening_balance:input.openingBalance??false,
  };
}

async function getLedgerSession(expectedOwner?: string): Promise<Result<{ client: ServerClient; ownerId: string }>> {
  const client = await createSupabaseServerClient();
  if (!client) return { ok: false, error: "Sổ cá nhân chưa được kết nối. Bạn vẫn có thể dùng bản mẫu." };
  const { data, error } = await client.auth.getUser();
  if (error || !data.user || (expectedOwner !== undefined && data.user.id !== expectedOwner)) {
    return { ok: false, error: authMessage };
  }
  return { ok: true, data: { client, ownerId: data.user.id } };
}

export async function loadAccountLedger(expectedOwner?: string): Promise<Result<{ ownerId: string; entries: Transaction[] }>> {
  try {
    const session = await getLedgerSession(expectedOwner);
    if (!session.ok) return session;
    const { client, ownerId } = session.data;
    const entries: Transaction[] = [];
    let cursor: string | undefined;
    while (true) {
      const query = client.from("transactions").select(fields).eq("user_id", ownerId).order("id").limit(250);
      const { data, error } = await (cursor ? query.gt("id", cursor) : query);
      if (error) return { ok: false, error: readMessage };
      if (!data.length) return { ok: true, data: { ownerId, entries } };
      entries.push(...data.map(fromRow));
      cursor = entries.at(-1)?.id;
    }
  } catch {
    return { ok: false, error: readMessage };
  }
}

export async function saveAccountTransaction(expectedOwner: string, input: unknown, id?: string): Promise<Result<Transaction>> {
  if (typeof expectedOwner !== "string" || !uuid.test(expectedOwner) ||
      (id !== undefined && (typeof id !== "string" || !uuid.test(id)))) return { ok: false, error: authMessage };
  const parsed = validateTransaction(input);
  if (!parsed.ok) return parsed;
  try {
    const session = await getLedgerSession(expectedOwner);
    if (!session.ok) return session;
    const { client, ownerId } = session.data;
    const table = client.from("transactions");
    const values = toRow(parsed.data);
    const write = id ? table.update(values).eq("id", id).eq("user_id", ownerId) : table.insert(values);
    const { data, error } = await write.select(fields).maybeSingle();
    if (error?.code==="23505"&&parsed.data.openingBalance) return {ok:false,error:"Sổ đã có số dư đầu kỳ. Hãy sửa giao dịch đó."};
    if (error) return { ok: false, error: writeMessage };
    if (!data) return { ok: false, error: missingMessage };
    return { ok: true, data: fromRow(data) };
  } catch {
    return { ok: false, error: writeMessage };
  }
}

export async function removeAccountTransaction(expectedOwner: string, id: string): Promise<Result<string>> {
  if (typeof expectedOwner !== "string" || !uuid.test(expectedOwner) ||
      typeof id !== "string" || !uuid.test(id)) return { ok: false, error: authMessage };
  try {
    const session = await getLedgerSession(expectedOwner);
    if (!session.ok) return session;
    const { client, ownerId } = session.data;
    const { data, error } = await client.from("transactions").delete()
      .eq("id", id).eq("user_id", ownerId).select("id").maybeSingle();
    if (error) return { ok: false, error: writeMessage };
    return data ? { ok: true, data: data.id } : { ok: false, error: missingMessage };
  } catch {
    return { ok: false, error: writeMessage };
  }
}
