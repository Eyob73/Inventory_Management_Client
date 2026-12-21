import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule, CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ExpenseApiService } from '../../services/expense-api.service';
import { ExpenseStore } from '../../store/expense.store';
import { ExpenseCategory } from '../../models/expense.model';
import { ExpenseSubnavComponent } from '../../components/expense-subnav/expense-subnav';
import { ConfirmDialogService } from '../../../../ui/confirm-dialog/confirm-dialog.service';

@Component({
  selector: 'app-expense-categories',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterLink, CurrencyPipe, MatIconModule, ExpenseSubnavComponent],
  template: `
    <div class="exp-page">
      <header class="exp-header">
        <div>
          <h1 class="exp-header-title">Expense Categories</h1>
          <p class="exp-header-subtitle">Manage database-backed categories. Referenced categories are safely deactivated instead of deleted.</p>
        </div>
        <button type="button" class="btn btn--primary" (click)="openCreate()">
          <mat-icon>add</mat-icon> New Category
        </button>
      </header>

      <app-expense-subnav />

      @if (loading()) {
        <div class="exp-card"><p class="exp-muted">Loading categories...</p></div>
      } @else {
        <div class="exp-grid-3">
          @for (cat of categories(); track cat.id) {
            <div class="exp-card" [style.opacity]="cat.isActive ? '1' : '0.65'">
              <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                <div style="display:flex; align-items:center; gap:10px;">
                  <span class="exp-icon-dot" [style.background]="cat.color || '#41674b'">
                    <mat-icon>{{ cat.icon || 'category' }}</mat-icon>
                  </span>
                  <div>
                    <div style="font-weight:700; color:var(--ink);">{{ cat.name }}</div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                      <span class="status-badge" [class.status--in]="cat.isActive" [class.status--inactive]="!cat.isActive">
                        {{ cat.isActive ? 'Active' : 'Inactive' }}
                      </span>
                      @if (cat.isSystemDefault) {
                        <span class="status-badge status--active">Shared Default</span>
                      }
                    </div>
                  </div>
                </div>
                <span class="exp-mono" style="font-weight:700;">{{ cat.totalAmount | currency:store.currencyCode():'symbol':'1.0-0' }}</span>
              </div>
              <p class="exp-muted" style="margin:10px 0;">{{ cat.description || 'No description' }}</p>
              <div class="exp-muted" style="margin-bottom:12px;">
                {{ cat.expenseCount }} expense(s) · {{ cat.recurringCount }} recurring · {{ cat.budgetCount }} budget(s)
              </div>
              <div style="display:flex; gap:8px; flex-wrap:wrap;">
                <a [routerLink]="['/expenses/list']" [queryParams]="{ categoryId: cat.id }" class="btn btn--outline btn--sm">View Expenses</a>
                @if (!cat.isSystemDefault) {
                  <button type="button" class="btn btn--ghost btn--sm" (click)="openEdit(cat)">Edit</button>
                  <button type="button" class="btn btn--ghost btn--sm" (click)="toggle(cat)">{{ cat.isActive ? 'Deactivate' : 'Activate' }}</button>
                  <button type="button" class="btn btn--ghost btn--sm" style="color:var(--rose);" (click)="remove(cat)">Delete</button>
                } @else {
                  <span class="exp-muted" style="align-self:center;">Read-only</span>
                }
              </div>
            </div>
          }
        </div>
      }

      @if (modalOpen()) {
        <div class="exp-modal-backdrop" (click)="modalOpen.set(false)">
          <div class="exp-modal" (click)="$event.stopPropagation()">
            <div class="exp-modal-header">
              <h2>{{ editingId() ? 'Edit Category' : 'New Expense Category' }}</h2>
              <button type="button" class="btn btn--ghost btn--sm" (click)="modalOpen.set(false)"><mat-icon>close</mat-icon></button>
            </div>
            <div class="exp-form-grid">
              <div class="exp-field exp-form-full">
                <label>Name *</label>
                <input type="text" [(ngModel)]="form.name" placeholder="e.g., Insurance" />
              </div>
              <div class="exp-field exp-form-full">
                <label>Description</label>
                <input type="text" [(ngModel)]="form.description" />
              </div>
              <div class="exp-field">
                <label>Material Icon</label>
                <input type="text" [(ngModel)]="form.icon" placeholder="e.g., home, bolt, wifi" />
              </div>
              <div class="exp-field">
                <label>Accent Color</label>
                <input type="color" [(ngModel)]="form.color" style="height:40px; padding:2px;" />
              </div>
            </div>
            <div class="exp-modal-footer">
              <button type="button" class="btn btn--outline" (click)="modalOpen.set(false)">Cancel</button>
              <button type="button" class="btn btn--primary" (click)="save()">Save Category</button>
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styleUrl: '../../styles/expense-shared.scss',
  styles: [`
    .exp-field { display: flex; flex-direction: column; gap: 6px; }
    .exp-field label { font-size: 0.82rem; font-weight: 600; color: var(--slate); }
    .exp-field input { padding: 9px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--paper); color: var(--ink); }
  `],
})
export class ExpenseCategoriesComponent implements OnInit {
  private api = inject(ExpenseApiService);
  private snack = inject(MatSnackBar);
  private confirm = inject(ConfirmDialogService);
  protected store = inject(ExpenseStore);

  readonly loading = signal(true);
  readonly categories = signal<ExpenseCategory[]>([]);
  readonly modalOpen = signal(false);
  readonly editingId = signal<string | null>(null);

  form = { name: '', description: '', icon: 'category', color: '#41674b', isActive: true };

  ngOnInit(): void {
    this.store.loadPermissions();
    this.store.loadSettings();
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.api.getCategories(true).subscribe({
      next: (list) => {
        this.categories.set(list);
        this.store.setCategories(list);
        this.loading.set(false);
      },
      error: (err: Error) => {
        this.snack.open(err?.message || 'Failed to load categories.', 'Close', { duration: 4000 });
        this.loading.set(false);
      },
    });
  }

  openCreate(): void {
    this.editingId.set(null);
    this.form = { name: '', description: '', icon: 'category', color: '#41674b', isActive: true };
    this.modalOpen.set(true);
  }

  openEdit(c: ExpenseCategory): void {
    this.editingId.set(c.id);
    this.form = { name: c.name, description: c.description || '', icon: c.icon || 'category', color: c.color || '#41674b', isActive: c.isActive };
    this.modalOpen.set(true);
  }

  save(): void {
    if (!this.form.name.trim()) {
      this.snack.open('Category name is required.', 'Close', { duration: 3000 });
      return;
    }
    const id = this.editingId();
    const obs$ = id ? this.api.updateCategory(id, this.form) : this.api.createCategory(this.form);
    obs$.subscribe({
      next: () => {
        this.modalOpen.set(false);
        this.snack.open(id ? 'Category updated.' : 'Category created.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
        this.load();
      },
      error: (err: Error) => this.snack.open(err?.message || 'Save failed.', 'Close', { duration: 4000 }),
    });
  }

  toggle(c: ExpenseCategory): void {
    this.api.toggleCategoryActive(c.id).subscribe({
      next: () => this.load(),
      error: (err: Error) => this.snack.open(err?.message || 'Action failed.', 'Close', { duration: 4000 }),
    });
  }

  remove(c: ExpenseCategory): void {
    this.confirm.confirmDelete('expense category', c.name).subscribe((ok) => {
      if (!ok) return;
      this.api.deleteCategory(c.id).subscribe({
        next: () => {
          this.snack.open('Category archived.', 'Close', { duration: 3000, panelClass: ['snackbar-success'] });
          this.load();
        },
        error: (err: Error) => this.snack.open(err?.message || 'Cannot delete referenced category.', 'Close', { duration: 5000 }),
      });
    });
  }
}

