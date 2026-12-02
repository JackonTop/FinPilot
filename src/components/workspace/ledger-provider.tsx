"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { deleteTransaction, readLedger, saveTransaction } from "@/app/ledger-actions";
import { signOut } from "@/app/auth/actions";
import { demoStorageKey, makeDemoLedger, parseDemoLedger } from "@/lib/finance/demo";
import { validateTransaction, vietnamToday, type Result, type Transaction, type TransactionInput } from "@/lib/finance/transactions";

type Mode = "guest" | "demo" | "account";
type LedgerView = {
  mode: Mode;
  entries: Transaction[] | null;
  ownerId?: string;
  error?: string;
};
const authEventKey = "finpilot.auth.change";
const storageError = "Không thể truy cập dữ liệu mẫu đã lưu. Kiểm tra bộ nhớ trình duyệt hoặc đặt lại dữ liệu mẫu.";
const unknownError = "Không thể hoàn tất thao tác. Vui lòng thử lại.";
const guest: LedgerView = { mode: "guest", entries: [] };

function readDemo(): Transaction[] {
  const saved = localStorage.getItem(demoStorageKey);
  if (saved === null) {
    const entries = makeDemoLedger(vietnamToday());
    localStorage.setItem(demoStorageKey, JSON.stringify(entries));
    return entries;
  }

  return parseDemoLedger(saved);
}

function signalAuthChange() {
  try {
    localStorage.setItem(authEventKey, crypto.randomUUID());
  } catch {
    // Other tabs will re-check their session when they regain focus.
  }
}

type LedgerContextValue = LedgerView & {
  busy: boolean;
  enterDemo(): void;
  retryAccount(): Promise<void>;
  resetDemo(): Result<null>;
  save(input: TransactionInput, id?: string): Promise<Result<Transaction>>;
  remove(id: string): Promise<Result<string>>;
  logout(): Promise<Result<null>>;
};

const Context = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: ReactNode }) {
  const requested = useSearchParams().get("mode");
  const selected: Mode = requested === "demo" || requested === "account" ? requested : "guest";
  return <SelectedLedger key={selected} selected={selected}>{children}</SelectedLedger>;
}

function SelectedLedger({ children, selected }: { children: ReactNode; selected: Mode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [view, setView] = useState<LedgerView>(selected === "guest" ? guest : { mode: selected, entries: null });
  const [busy, setBusy] = useState(false);
  const mode = useRef<Mode>(selected);
  const request = useRef(0);
  const locked = useRef(false);

  const loadDemo = useCallback(() => {
    if (locked.current) return;
    request.current++;
    mode.current = "demo";
    try {
      setView({ mode: "demo", entries: readDemo() });
    } catch {
      setView({ mode: "demo", entries: makeDemoLedger(vietnamToday()), error: storageError });
    }
  }, []);

  const retryAccount = useCallback(async (background = false) => {
    const current = ++request.current;
    mode.current = "account";
    if (!background) setView({ mode: "account", entries: null });
    try {
      const result = await readLedger();
      if (current !== request.current) return;
      setView(result.ok
        ? { mode: "account", entries: result.data.entries, ownerId: result.data.ownerId }
        : { mode: "account", entries: null, error: result.error });
    } catch {
      if (current === request.current) setView({ mode: "account", entries: null, error: unknownError });
    }
  }, []);

  const invalidateRead = useCallback(() => { request.current++; }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (selected === "demo") loadDemo();
      if (selected === "account") {
        const url = new URL(window.location.href);
        if (url.searchParams.get("auth") === "updated") {
          signalAuthChange();
          url.searchParams.delete("auth");
          window.history.replaceState(null, "", url);
        }
        void retryAccount();
      }
    }, 0);

    const syncStorage = (event: StorageEvent) => {
      if (event.key === demoStorageKey && mode.current === "demo") loadDemo();
      if (event.key === authEventKey && mode.current === "account") void retryAccount();
    };
    const recheckSession = () => {
      if (!document.hidden && mode.current === "account" && !locked.current) void retryAccount(true);
    };
    const restoreSession = (event: PageTransitionEvent) => {
      if (event.persisted && mode.current === "account") void retryAccount();
    };
    window.addEventListener("storage", syncStorage);
    window.addEventListener("pageshow", restoreSession);
    document.addEventListener("visibilitychange", recheckSession);
    return () => {
      window.clearTimeout(timer);
      invalidateRead();
      window.removeEventListener("storage", syncStorage);
      window.removeEventListener("pageshow", restoreSession);
      document.removeEventListener("visibilitychange", recheckSession);
    };
  }, [selected, loadDemo, retryAccount, invalidateRead]);

  function editDemo<T>(apply: (entries: Transaction[]) => Result<{ entries: Transaction[]; value: T }>): Result<T> {
    try {
      const change = apply(readDemo());
      if (!change.ok) return change;
      localStorage.setItem(demoStorageKey, JSON.stringify(change.data.entries));
      setView({ mode: "demo", entries: change.data.entries });
      return { ok: true, data: change.data.value };
    } catch {
      return { ok: false, error: storageError };
    }
  }

  function resetDemo(): Result<null> {
    if (mode.current !== "demo") return { ok: false, error: unknownError };
    try {
      const entries = makeDemoLedger(vietnamToday());
      localStorage.setItem(demoStorageKey, JSON.stringify(entries));
      setView({ mode: "demo", entries });
      return { ok: true, data: null };
    } catch {
      return { ok: false, error: storageError };
    }
  }

  async function runAccount<T>(operation: () => Promise<Result<T>>, apply: (entry: T) => void): Promise<Result<T>> {
    if (locked.current) return { ok: false, error: "Một thay đổi đang được xử lý." };
    locked.current = true;
    setBusy(true);
    const current = request.current;
    try {
      const result = await operation();
      if (result.ok && current === request.current && mode.current === "account") apply(result.data);
      if (result.ok && current !== request.current && mode.current === "account") void retryAccount();
      return result;
    } catch {
      return { ok: false, error: unknownError };
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function save(input: TransactionInput, id?: string): Promise<Result<Transaction>> {
    const validated = validateTransaction(input);
    if (!validated.ok) return validated;
    const data = validated.data;

    if (mode.current === "demo") {
      return editDemo(entries => {
        if (data.openingBalance) return {ok:false,error:"Số dư đầu kỳ của demo được cố định."};
        if (id && !entries.some(entry => entry.id === id)) return { ok: false, error: "Giao dịch không còn khả dụng." };
        if (id && entries.some(entry => entry.id === id && entry.openingBalance)) return { ok: false, error: "Số dư đầu kỳ của demo được cố định." };
        const value = { ...data, id: id ?? crypto.randomUUID() };
        return { ok: true, data: { entries: [...entries.filter(entry => entry.id !== value.id), value], value } };
      });
    }

    const owner = view.ownerId;
    if (mode.current !== "account" || !owner) return { ok: false, error: unknownError };
    return runAccount(() => saveTransaction(owner, data, id), value => {
      setView(previous => previous.ownerId === owner
        ? { ...previous, entries: [...(previous.entries ?? []).filter(entry => entry.id !== value.id), value] }
        : previous);
    });
  }

  async function remove(id: string): Promise<Result<string>> {
    if (mode.current === "demo") {
      return editDemo(entries => {
        if (!entries.some(entry => entry.id === id)) return { ok: false, error: "Giao dịch không còn khả dụng." };
        if (entries.some(entry => entry.id === id && entry.openingBalance)) return { ok: false, error: "Số dư đầu kỳ của demo được cố định." };
        return { ok: true, data: { entries: entries.filter(entry => entry.id !== id), value: id } };
      });
    }

    const owner = view.ownerId;
    if (mode.current !== "account" || !owner) return { ok: false, error: unknownError };
    return runAccount(() => deleteTransaction(owner, id), removed => {
      setView(previous => previous.ownerId === owner
        ? { ...previous, entries: (previous.entries ?? []).filter(entry => entry.id !== removed) }
        : previous);
    });
  }

  async function logout(): Promise<Result<null>> {
    if (mode.current !== "account") return { ok: false, error: unknownError };
    const result = await runAccount(async (): Promise<Result<null>> => {
      const response = await signOut();
      return response.error ? { ok: false, error: response.error } : { ok: true, data: null };
    }, () => {});
    if (result.ok) {
      request.current++;
      mode.current = "guest";
      setView(guest);
      signalAuthChange();
      router.replace("/");
    }
    return result;
  }

  return (
    <Context.Provider value={{ ...view, busy, enterDemo: () => router.push(ledgerHref(pathname, "demo")), retryAccount, resetDemo, save, remove, logout }}>
      {children}
    </Context.Provider>
  );
}

export function useLedger() {
  const value = useContext(Context);
  if (!value) throw new Error("LedgerProvider is required");
  return value;
}

export function ledgerHref(path: string, mode: Mode) {
  return mode === "guest" ? path : path + "?mode=" + mode;
}
