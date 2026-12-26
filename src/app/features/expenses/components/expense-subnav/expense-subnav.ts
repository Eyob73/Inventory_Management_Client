import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { ExpenseStore } from '../../store/expense.store';

interface SubnavItem {
  label: string;
  path: string;
  icon: string;
  visible?: () => boolean;
}

@Component({
  selector: 'app-expense-subnav',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, MatIconModule],
  template: `
    <nav class="exp-subnav" aria-label="Expense Tracker navigation">
      @for (item of items; track item.path) {
        @if (!item.visible || item.visible()) {
          <a [routerLink]="item.path" routerLinkActive="is-active" class="exp-subnav-link">
            <mat-icon>{{ item.icon }}</mat-icon>
            <span>{{ item.label }}</span>
          </a>
        }
      }
    </nav>
  `,
  styles: [`
    .exp-subnav {
      display: flex;
      gap: 6px;
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
      padding: 2px 0 6px;
      border-bottom: 1px solid var(--border);
      scrollbar-width: none;
    }
    .exp-subnav::-webkit-scrollbar {
      display: none;
    }
    .exp-subnav-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 12px;
      border-radius: 10px;
      font-size: 0.84rem;
      font-weight: 500;
      color: var(--slate);
      text-decoration: none;
      white-space: nowrap;
      flex-shrink: 0;
      transition: all var(--transition-fast);
    }
    @media (max-width: 640px) {
      .exp-subnav {
        gap: 4px;
      }
      .exp-subnav-link {
        padding: 7px 10px;
        font-size: 0.8rem;
      }
    }
    .exp-subnav-link mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .exp-subnav-link:hover {
      background: var(--moss-soft);
      color: var(--ink);
    }
    .exp-subnav-link.is-active {
      background: var(--moss-soft);
      color: var(--moss);
      font-weight: 600;
    }
  `],
})
export class ExpenseSubnavComponent {
  private store = inject(ExpenseStore);

  readonly items: SubnavItem[] = [
    { label: 'Dashboard', path: '/expenses/dashboard', icon: 'insights' },
    { label: 'All Expenses', path: '/expenses/list', icon: 'receipt_long' },
    { label: 'Add Expense', path: '/expenses/new', icon: 'add_circle_outline', visible: () => this.store.canCreate() },
    { label: 'Categories', path: '/expenses/categories', icon: 'category', visible: () => this.store.canManageCategories() },
    { label: 'Payment Methods', path: '/expenses/payment-methods', icon: 'account_balance_wallet', visible: () => this.store.canManagePaymentMethods() },
    { label: 'Recurring', path: '/expenses/recurring', icon: 'autorenew', visible: () => this.store.canManageRecurring() },
    { label: 'Budgets', path: '/expenses/budgets', icon: 'savings', visible: () => this.store.canManageBudgets() },
    { label: 'Reports', path: '/expenses/reports', icon: 'bar_chart', visible: () => this.store.canViewReports() },
    { label: 'Settings', path: '/expenses/settings', icon: 'tune', visible: () => this.store.canManageSettings() },
  ];
}

