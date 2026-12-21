export type ExpenseStatus = 'Paid' | 'Unpaid';
export type RecurrenceFrequency = 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Yearly' | 'Custom';
export type RecurringExpenseStatus = 'Active' | 'Paused' | 'Terminated' | 'Completed';
export type BudgetPeriodType = 'Monthly' | 'Yearly' | 'Custom';
export type BudgetAlertLevel = 'Normal' | 'Warning' | 'Critical' | 'Exceeded';

export interface ExpensePermissions {
  role: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canManageCategories: boolean;
  canManagePaymentMethods: boolean;
  canManageRecurring: boolean;
  canManageBudgets: boolean;
  canViewReports: boolean;
  canExportReports: boolean;
  canManageSettings: boolean;
  ownExpensesOnly: boolean;
  permissions: string[];
}

export interface ExpenseSettings {
  id: string;
  currencyCode: string;
  defaultWarningThresholdPercent: number;
  defaultCriticalThresholdPercent: number;
  autoGenerateRecurringEnabled: boolean;
  defaultRecurringCatchUpMissed: boolean;
  requireCategory: boolean;
  requirePaymentMethod: boolean;
  requireReceiptAboveAmount?: number | null;
  maxAttachmentSizeMb: number;
  fiscalYearStartMonth: number;
  updatedAt: string;
}

export interface ExpenseCategory {
  id: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  isActive: boolean;
  isSystemDefault: boolean;
  sortOrder: number;
  expenseCount: number;
  totalAmount: number;
  recurringCount: number;
  budgetCount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveExpenseCategoryRequest {
  name: string;
  description?: string | null;
  icon?: string | null;
  color?: string | null;
  isActive: boolean;
  sortOrder?: number;
}

export interface ExpensePaymentMethod {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  icon?: string | null;
  requiresReference: boolean;
  isActive: boolean;
  isSystemDefault: boolean;
  sortOrder: number;
  expenseCount: number;
  totalAmount: number;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveExpensePaymentMethodRequest {
  name: string;
  code?: string | null;
  description?: string | null;
  icon?: string | null;
  requiresReference: boolean;
  isActive: boolean;
  sortOrder?: number;
}

export interface ExpenseAttachment {
  id: string;
  expenseId: string;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  downloadUrl: string;
  uploadedByName?: string | null;
  uploadedAt: string;
}

export interface Expense {
  id: string;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  amount: number;
  expenseDate: string;
  paymentMethodId?: string | null;
  paymentMethodName?: string | null;
  paymentMethodIcon?: string | null;
  paymentReference?: string | null;
  paidTo?: string | null;
  vendorName?: string | null;
  notes?: string | null;
  status: ExpenseStatus;
  paidAt?: string | null;
  recurringExpenseId?: string | null;
  recurringExpenseTitle?: string | null;
  recurringPeriodKey?: string | null;
  idempotencyKey?: string | null;
  createdByUserId?: string | null;
  createdByName?: string | null;
  updatedByName?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  attachmentCount: number;
  attachments: ExpenseAttachment[];
}

export interface SaveExpenseRequest {
  title: string;
  description?: string | null;
  categoryId?: string | null;
  amount: number;
  expenseDate: string;
  paymentMethodId?: string | null;
  paymentReference?: string | null;
  paidTo?: string | null;
  vendorName?: string | null;
  notes?: string | null;
  status: ExpenseStatus;
  idempotencyKey?: string | null;
}

export interface ExpenseQuery {
  search?: string;
  categoryId?: string | null;
  paymentMethodId?: string | null;
  status?: ExpenseStatus | '';
  dateRange?: string;
  startDate?: string | null;
  endDate?: string | null;
  minAmount?: number | null;
  maxAmount?: number | null;
  vendorName?: string;
  sortBy?: string;
  descending?: boolean;
  page?: number;
  pageSize?: number;
}

export interface PagedExpenseResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  totalAmount: number;
}

export interface RecurringExpense {
  id: string;
  title: string;
  description?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryIcon?: string | null;
  categoryColor?: string | null;
  paymentMethodId?: string | null;
  paymentMethodName?: string | null;
  expectedAmount: number;
  paidTo?: string | null;
  vendorName?: string | null;
  notes?: string | null;
  frequency: RecurrenceFrequency;
  intervalCount: number;
  customIntervalDays?: number | null;
  startDate: string;
  nextDueDate: string;
  endDate?: string | null;
  lastGeneratedDate?: string | null;
  lastGeneratedPeriodKey?: string | null;
  status: RecurringExpenseStatus;
  autoGenerate: boolean;
  autoMarkPaid: boolean;
  catchUpMissedPeriods: boolean;
  generatedExpenseCount: number;
  missedPeriodsCount: number;
  createdByName?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveRecurringExpenseRequest {
  title: string;
  description?: string | null;
  categoryId?: string | null;
  paymentMethodId?: string | null;
  expectedAmount: number;
  paidTo?: string | null;
  vendorName?: string | null;
  notes?: string | null;
  frequency: RecurrenceFrequency;
  intervalCount: number;
  customIntervalDays?: number | null;
  startDate: string;
  nextDueDate?: string | null;
  endDate?: string | null;
  autoGenerate: boolean;
  autoMarkPaid: boolean;
  catchUpMissedPeriods: boolean;
  idempotencyKey?: string | null;
}

export interface RecurringGenerationResult {
  processedTemplates: number;
  generatedExpensesCount: number;
  skippedDuplicatesCount: number;
  skippedMissedPeriodsCount: number;
  generatedExpenses: Expense[];
}

export interface ExpenseBudget {
  id: string;
  name: string;
  categoryId?: string | null;
  categoryName?: string | null;
  categoryColor?: string | null;
  categoryIcon?: string | null;
  periodType: BudgetPeriodType;
  amount: number;
  startDate: string;
  endDate: string;
  warningThresholdPercent: number;
  criticalThresholdPercent: number;
  isActive: boolean;
  notes?: string | null;
  actualSpent: number;
  unpaidScheduledInPeriod: number;
  remainingAmount: number;
  utilizationPercent: number;
  alertLevel: BudgetAlertLevel;
  isExceeded: boolean;
  transactionCount: number;
  createdByName?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface SaveExpenseBudgetRequest {
  name: string;
  categoryId?: string | null;
  periodType: BudgetPeriodType;
  amount: number;
  startDate: string;
  endDate: string;
  warningThresholdPercent?: number | null;
  criticalThresholdPercent?: number | null;
  isActive: boolean;
  notes?: string | null;
  idempotencyKey?: string | null;
}

export interface ExpenseBudgetSummary {
  totalBudgets: number;
  activeBudgets: number;
  normalCount: number;
  warningCount: number;
  criticalCount: number;
  exceededCount: number;
  totalBudgetedAmount: number;
  totalActualSpent: number;
  totalRemaining: number;
  overallUtilizationPercent: number;
  alerts: ExpenseBudget[];
}

export interface ExpenseTrendPoint {
  label: string;
  periodStart: string;
  amount: number;
  count: number;
}

export interface ExpenseCategoryBreakdown {
  categoryId?: string | null;
  categoryName: string;
  icon?: string | null;
  color?: string | null;
  amount: number;
  count: number;
  percentage: number;
}

export interface ExpensePaymentMethodBreakdown {
  paymentMethodId?: string | null;
  paymentMethodName: string;
  icon?: string | null;
  amount: number;
  count: number;
  percentage: number;
}

export interface ExpenseDashboard {
  currencyCode: string;
  dateRange: string;
  startDate: string;
  endDate: string;
  totalExpensesAllTime: number;
  expensesToday: number;
  expensesThisWeek: number;
  expensesThisMonth: number;
  expensesThisYear: number;
  totalForSelectedRange: number;
  expenseCountForSelectedRange: number;
  averageDailyExpense: number;
  previousPeriodTotal: number;
  periodChangePercent: number;
  unpaidDueCount: number;
  unpaidDueAmount: number;
  activeRecurringCount: number;
  highestCategory?: ExpenseCategoryBreakdown | null;
  recentExpenses: Expense[];
  monthlyTrends: ExpenseTrendPoint[];
  categoryDistribution: ExpenseCategoryBreakdown[];
  paymentMethodDistribution: ExpensePaymentMethodBreakdown[];
  budgetAlerts: ExpenseBudget[];
}

export interface ExpenseAuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  changesJson?: string | null;
  performedByName?: string | null;
  performedByRole?: string | null;
  timestampUtc: string;
}

export interface ExpenseReportQuery {
  reportType: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'category' | 'payment_method' | 'custom' | 'history' | 'budget';
  dateRange?: string;
  startDate?: string | null;
  endDate?: string | null;
  categoryId?: string | null;
  paymentMethodId?: string | null;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface ExpenseReport {
  reportType: string;
  currencyCode: string;
  startDate: string;
  endDate: string;
  previousStartDate: string;
  previousEndDate: string;
  totalAmount: number;
  totalCount: number;
  averagePerDay: number;
  averagePerTransaction: number;
  highestTransactionAmount: number;
  previousPeriodTotal: number;
  periodChangeAmount: number;
  periodChangePercent: number;
  trend: ExpenseTrendPoint[];
  categories: ExpenseCategoryBreakdown[];
  paymentMethods: ExpensePaymentMethodBreakdown[];
  budgets: ExpenseBudget[];
  transactions: Expense[];
  history: ExpenseAuditLog[];
  totalRowCount: number;
  page: number;
  pageSize: number;
}

