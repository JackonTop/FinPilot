import { calculateSavingsPlan, forecastCashFlow, savingsPlanningContext, simulatePurchase, type ForecastInput, type GoalInput, type PurchaseInput, type SavingsGoal } from "./predictive";
import { getFinancialSummary, getMonthlyCashFlow, getSpendingByCategory, type FinancialPeriod } from "./calculations";
import { filterTransactions, type Result, type Transaction, type TransactionFilters, type TransactionInput } from "./transactions";

export interface LedgerRepository {
  list(): Promise<Result<Transaction[]>>;
  create(input: TransactionInput): Promise<Result<Transaction>>;
  update(id: string, input: TransactionInput): Promise<Result<Transaction>>;
  remove(id: string): Promise<Result<string>>;
}

/** Bind to a single trusted ledger source before exposing tools. */
export function createReadOnlyFinancialService(repository: Pick<LedgerRepository, "list">, goals?: {list():Promise<Result<SavingsGoal[]>>}) {
  return {
    async getTransactions(filters?: TransactionFilters) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: filterTransactions(result.data, filters) } : result;
    },
    async getFinancialSummary(period: FinancialPeriod, budgetVnd?: number) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: getFinancialSummary(result.data, period, budgetVnd) } : result;
    },
    async getSpendingByCategory(period: FinancialPeriod) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: getSpendingByCategory(result.data, period) } : result;
    },
    async getMonthlyCashFlow(asOf: string, months?: number) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: getMonthlyCashFlow(result.data, asOf, months) } : result;
    },
    async forecastCashFlow(input: ForecastInput) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: forecastCashFlow(result.data, input) } : result;
    },
    async simulatePurchase(input: PurchaseInput) {
      const result = await repository.list();
      return result.ok ? { ok: true as const, data: simulatePurchase(result.data, input) } : result;
    },
    async getSavingsGoals(): Promise<Result<SavingsGoal[]>> {
      return goals ? goals.list() : {ok: false, error: "Kho mục tiêu chưa được kết nối."};
    },
    async calculateSavingsPlan(goal: GoalInput, asOf: string) {
      const result = await repository.list();
      if(!result.ok)return result;
      const {capacityVnd,forecast}=savingsPlanningContext(result.data,asOf);
      return {ok:true as const,data:calculateSavingsPlan(goal,asOf,capacityVnd,forecast)};
    },
  };
}

export function createFinancialService(repository: LedgerRepository, goals?: {list():Promise<Result<SavingsGoal[]>>}) {
  return {
    ...createReadOnlyFinancialService(repository, goals),
    createTransaction(input: TransactionInput) {
      return repository.create(input);
    },
  };
}
