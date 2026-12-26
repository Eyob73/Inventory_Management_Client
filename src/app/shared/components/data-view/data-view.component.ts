import { Component, Input, Output, EventEmitter, inject, signal, effect, ContentChild, TemplateRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatButtonModule } from '@angular/material/button';
import { TranslocoPipe } from '@jsverse/transloco';

export interface DataViewCardField {
  key: string;
  label?: string;
  type?: 'text' | 'image' | 'badge' | 'currency' | 'date' | 'code' | 'custom';
  valueFn?: (item: any) => any;
  badgeClassFn?: (item: any) => string;
  imageFallbackIcon?: string;
}

export interface DataViewAction {
  id: string;
  icon: string;
  label: string;
  color?: string; // primary, warn, accent
  visibleFn?: (item: any) => boolean;
}

@Component({
  selector: 'app-data-view',
  standalone: true,
  imports: [CommonModule, MatIconModule, MatTooltipModule, MatButtonModule, TranslocoPipe],
  template: `
    <div class="data-view-toolbar">
      <div class="data-view-toolbar-content">
        <ng-content select="[toolbar-start]"></ng-content>
      </div>
      <div class="data-view-toggle">
        <div class="view-toggle-group" role="group" aria-label="View mode">
          <button
            type="button"
            class="view-toggle-btn"
            [class.view-toggle-btn--active]="viewMode() === 'table'"
            (click)="onViewChange('table')"
            [attr.aria-label]="'viewToggle.table' | transloco"
            [attr.aria-pressed]="viewMode() === 'table'"
          >
            <svg
              class="view-toggle-icon"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3v18" />
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
              <path d="M3 15h18" />
            </svg>
            <span class="view-toggle-tooltip" role="tooltip" aria-hidden="true">
              {{ 'viewToggle.table' | transloco }}
            </span>
          </button>
          <button
            type="button"
            class="view-toggle-btn"
            [class.view-toggle-btn--active]="viewMode() === 'card'"
            (click)="onViewChange('card')"
            [attr.aria-label]="'viewToggle.card' | transloco"
            [attr.aria-pressed]="viewMode() === 'card'"
          >
            <svg
              class="view-toggle-icon"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect width="7" height="7" x="3" y="3" rx="1" />
              <rect width="7" height="7" x="14" y="3" rx="1" />
              <rect width="7" height="7" x="14" y="14" rx="1" />
              <rect width="7" height="7" x="3" y="14" rx="1" />
            </svg>
            <span class="view-toggle-tooltip" role="tooltip" aria-hidden="true">
              {{ 'viewToggle.card' | transloco }}
            </span>
          </button>
        </div>
      </div>
    </div>

    @if (viewMode() === 'table') {
      <div class="data-view-table-container">
        <ng-content select="[table-view]"></ng-content>
      </div>
    } @else {
      <div class="data-view-cards-container">
        <div class="cards-grid">
          @for (item of data; track item.id || $index) {
            <div class="data-card" [class.data-card--clickable]="cardClicked.observed">
              <div class="data-card-content" (click)="onCardContentClick(item)">
                @for (field of cardFields; track field.key) {
                  @if (field.type === 'image') {
                    <div class="card-image-wrapper">
                      @if (getFieldValue(item, field)) {
                        <img [src]="getFieldValue(item, field)" [alt]="field.label" class="card-image"/>
                      } @else {
                        <div class="card-image-placeholder">
                          <mat-icon>{{ field.imageFallbackIcon || 'image' }}</mat-icon>
                        </div>
                      }
                    </div>
                  } @else if (field.type === 'badge') {
                    <div class="card-field field-badge">
                      <span class="field-label" *ngIf="field.label">{{ field.label }}</span>
                      <span class="status-badge" [ngClass]="field.badgeClassFn ? field.badgeClassFn(item) : ''">
                        {{ getFieldValue(item, field) }}
                      </span>
                    </div>
                  } @else if (field.type === 'code') {
                    <div class="card-field field-code">
                      <span class="field-label" *ngIf="field.label">{{ field.label }}</span>
                      <code class="code-tag">{{ getFieldValue(item, field) }}</code>
                    </div>
                  } @else if (field.type === 'currency') {
                    <div class="card-field field-currency">
                      <span class="field-label" *ngIf="field.label">{{ field.label }}</span>
                      <span class="field-value">{{ getFieldValue(item, field) | currency:'':'':'1.2-2' }} ETB</span>
                    </div>
                  } @else if (field.type === 'date') {
                    <div class="card-field field-date">
                      <span class="field-label" *ngIf="field.label">{{ field.label }}</span>
                      <span class="field-value">{{ getFieldValue(item, field) | date:'mediumDate' }}</span>
                    </div>
                  } @else if (field.type === 'custom') {
                     <ng-container *ngTemplateOutlet="customCardField; context: { $implicit: item, field: field }"></ng-container>
                  } @else {
                    <div class="card-field field-text" [ngClass]="{'card-title': field.key === 'name' || field.key === 'title'}">
                      <span class="field-label" *ngIf="field.label && field.key !== 'name' && field.key !== 'title'">{{ field.label }}</span>
                      <span class="field-value">{{ getFieldValue(item, field) || '—' }}</span>
                    </div>
                  }
                }
              </div>
              @if (actions && actions.length > 0) {
                <div class="data-card-actions" (click)="$event.stopPropagation()">
                  @for (action of actions; track action.id) {
                    @if (!action.visibleFn || action.visibleFn(item)) {
                      <button mat-icon-button [color]="action.color" [matTooltip]="action.label" [attr.aria-label]="action.label" (click)="onAction(action.id, item)">
                        <mat-icon>{{ action.icon }}</mat-icon>
                      </button>
                    }
                  }
                </div>
              }
            </div>
          }
        </div>
      </div>
    }

    @if (data && data.length === 0) {
      <div class="data-view-empty">
        <ng-content select="[empty-state]"></ng-content>
      </div>
    }
    
    <ng-content select="[paginator]"></ng-content>
  `,
  styles: [`
    .data-view-toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      flex-wrap: wrap;
      gap: 16px;
    }
    .data-view-toolbar-content {
      flex: 1;
    }
    .data-view-toggle {
      display: inline-flex;
      align-items: center;
    }
    .view-toggle-group {
      display: inline-flex;
      align-items: center;
      background: var(--canvas, #f5f5f4);
      border: 1px solid var(--border, #e1e1df);
      border-radius: 8px;
      padding: 3px;
      gap: 3px;
      box-shadow: inset 0 1px 2px rgba(10, 10, 10, 0.04);
      transition: background-color var(--transition-fast, 0.15s ease),
                  border-color var(--transition-fast, 0.15s ease);
    }
    :host-context(.dark-theme) .view-toggle-group {
      background: var(--paper, #0a0a0b);
      border-color: var(--line, #232326);
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.4);
    }
    .view-toggle-btn {
      position: relative;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid transparent;
      border-radius: 6px;
      background: transparent;
      color: var(--text-muted, var(--slate, #6b6b6b));
      cursor: pointer;
      user-select: none;
      transition: background-color var(--transition-fast, 0.15s cubic-bezier(0.4, 0, 0.2, 1)),
                  color var(--transition-fast, 0.15s cubic-bezier(0.4, 0, 0.2, 1)),
                  border-color var(--transition-fast, 0.15s cubic-bezier(0.4, 0, 0.2, 1)),
                  box-shadow var(--transition-fast, 0.15s cubic-bezier(0.4, 0, 0.2, 1)),
                  transform var(--transition-fast, 0.15s cubic-bezier(0.4, 0, 0.2, 1));
    }
    .view-toggle-btn:hover:not(.view-toggle-btn--active) {
      color: var(--ink, #0a0a0a);
      background: rgba(10, 10, 10, 0.05);
    }
    :host-context(.dark-theme) .view-toggle-btn:hover:not(.view-toggle-btn--active) {
      color: var(--ink, #f4f4f3);
      background: rgba(255, 255, 255, 0.06);
    }
    .view-toggle-btn--active {
      background: var(--surface, #ffffff);
      color: var(--ink, #0a0a0a);
      border-color: rgba(10, 10, 10, 0.08);
      box-shadow: 0 1px 3px rgba(10, 10, 10, 0.08), 0 1px 2px rgba(10, 10, 10, 0.04);
    }
    :host-context(.dark-theme) .view-toggle-btn--active {
      background: var(--surface, #151517);
      color: var(--ink, #f4f4f3);
      border-color: rgba(255, 255, 255, 0.12);
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.5), 0 0 0 1px rgba(255, 255, 255, 0.05);
    }
    .view-toggle-btn:focus-visible {
      outline: 2px solid var(--primary, #5b7553);
      outline-offset: 1px;
      z-index: 1;
    }
    .view-toggle-btn:active {
      transform: scale(0.96);
    }
    .view-toggle-icon {
      width: 16px;
      height: 16px;
      stroke-width: 2;
      display: block;
      flex-shrink: 0;
      pointer-events: none;
    }
    .view-toggle-tooltip {
      position: absolute;
      bottom: calc(100% + 7px);
      left: 50%;
      transform: translate(-50%, 4px);
      background: #1e1e24;
      color: #ffffff;
      font-size: 11px;
      font-weight: 500;
      line-height: 1.2;
      white-space: nowrap;
      padding: 4px 8px;
      border-radius: 6px;
      border: 1px solid rgba(255, 255, 255, 0.08);
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.16), 0 1px 3px rgba(0, 0, 0, 0.1);
      pointer-events: none;
      opacity: 0;
      visibility: hidden;
      z-index: 100;
      transition: opacity 180ms ease,
                  transform 180ms cubic-bezier(0.16, 1, 0.3, 1),
                  visibility 180ms;
    }
    .view-toggle-tooltip::after {
      content: '';
      position: absolute;
      top: 100%;
      left: 50%;
      transform: translateX(-50%);
      border: 4px solid transparent;
      border-top-color: #1e1e24;
    }
    :host-context(.dark-theme) .view-toggle-tooltip {
      background: #28282e;
      color: #f4f4f3;
      border-color: rgba(255, 255, 255, 0.14);
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.5), 0 1px 3px rgba(0, 0, 0, 0.4);
    }
    :host-context(.dark-theme) .view-toggle-tooltip::after {
      border-top-color: #28282e;
    }
    .view-toggle-btn:hover .view-toggle-tooltip,
    .view-toggle-btn:focus-visible .view-toggle-tooltip {
      opacity: 1;
      visibility: visible;
      transform: translate(-50%, 0);
    }
    @media (hover: none) {
      .view-toggle-tooltip {
        display: none !important;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .view-toggle-tooltip {
        transition: none !important;
        transform: translate(-50%, 0) !important;
      }
    }
    .cards-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
      gap: 16px;
      margin-bottom: 16px;
    }
    .data-card {
      background: var(--surface, var(--mat-sys-surface, #ffffff));
      border: 1px solid var(--border, var(--mat-sys-outline-variant, #e0e0e0));
      border-radius: 16px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
      box-shadow: var(--shadow-sm, 0 2px 4px rgba(0,0,0,0.05));
      transition: box-shadow 0.2s var(--ease, ease), border-color 0.2s var(--ease, ease), transform 0.2s var(--ease, ease);
    }
    @media (hover: hover) and (pointer: fine) {
      .data-card:hover {
        box-shadow: var(--shadow-md, 0 4px 8px rgba(0,0,0,0.1));
      }
      .data-card--clickable:hover {
        background: var(--surface, var(--mat-sys-surface, #ffffff));
        border-color: var(--primary, #0ea5e9);
        transform: translateY(-2px);
      }
      :host-context(.dark-theme) .data-card--clickable:hover {
        background: var(--surface, var(--mat-sys-surface-container));
      }
      .data-card--clickable:hover .card-field.field-text.card-title .field-value {
        color: var(--primary, #0ea5e9);
      }
    }
    .data-card--clickable {
      user-select: none;
    }
    .data-card--clickable .data-card-content {
      cursor: pointer;
    }
    .data-card:active,
    .data-card--clickable:active {
      background: var(--surface, var(--mat-sys-surface, #ffffff));
    }
    .data-card--clickable:has(.data-card-content:active) {
      transform: scale(0.99);
    }
    :host-context(.dark-theme) .data-card {
      background: var(--surface, var(--mat-sys-surface-container));
      border-color: var(--border, var(--mat-sys-outline-variant));
    }
    :host-context(.dark-theme) .data-card:active,
    :host-context(.dark-theme) .data-card--clickable:active {
      background: var(--surface, var(--mat-sys-surface-container));
    }
    @media (hover: none), (pointer: coarse) {
      .data-card:not(:active),
      .data-card--clickable:not(:active) {
        background: var(--surface, var(--mat-sys-surface, #ffffff));
        transform: none;
      }
      :host-context(.dark-theme) .data-card:not(:active),
      :host-context(.dark-theme) .data-card--clickable:not(:active) {
        background: var(--surface, var(--mat-sys-surface-container));
      }
    }
    .data-card-content {
      padding: 16px;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
      -webkit-tap-highlight-color: transparent;
      touch-action: manipulation;
    }
    .card-image-wrapper {
      width: 100%;
      height: 160px;
      background: var(--mat-sys-surface-variant, #f5f5f5);
      border-radius: 4px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 8px;
    }
    .card-image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .card-image-placeholder mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      color: var(--mat-sys-on-surface-variant, #9e9e9e);
    }
    .card-field {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      font-size: 14px;
    }
    .card-field.field-text.card-title {
      font-size: 16px;
      font-weight: 600;
      justify-content: flex-start;
      margin-bottom: 4px;
      color: var(--mat-sys-on-surface);
    }
    .field-label {
      color: var(--mat-sys-on-surface-variant, #666);
      font-size: 12px;
      margin-right: 8px;
    }
    .field-value {
      font-weight: 500;
      color: var(--mat-sys-on-surface);
      word-break: break-word;
    }
    .code-tag {
      background: var(--mat-sys-surface-variant, #f0f0f0);
      padding: 2px 6px;
      border-radius: 4px;
      font-family: monospace;
      font-size: 12px;
    }
    .data-card-actions {
      display: flex;
      justify-content: flex-end;
      padding: 8px;
      border-top: 1px solid var(--border, var(--mat-sys-outline-variant, #e0e0e0));
      background: var(--paper, var(--mat-sys-surface-container, #fafafa));
      gap: 4px;
    }
    .data-card-actions mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
      line-height: 20px;
    }
    :host-context(.dark-theme) .data-card-actions {
      border-color: var(--border, var(--mat-sys-outline-variant));
      background: var(--paper, var(--mat-sys-surface-container-high));
    }
    .status-badge {
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
      display: inline-block;
    }
    .status-badge.status--active {
      background: rgba(46, 125, 50, 0.1);
      color: #2e7d32;
    }
    .status-badge.status--inactive {
      background: rgba(198, 40, 40, 0.1);
      color: #c62828;
    }
    .status-badge.status--low-stock {
      background: rgba(239, 108, 0, 0.1);
      color: #ef6c00;
    }
    .status-badge.status--out-of-stock {
      background: rgba(198, 40, 40, 0.1);
      color: #c62828;
    }
    .status-badge.status--in-stock {
      background: rgba(46, 125, 50, 0.1);
      color: #2e7d32;
    }
    :host-context(.dark-theme) .status-badge.status--active, :host-context(.dark-theme) .status-badge.status--in-stock {
      background: rgba(129, 199, 132, 0.2);
      color: #81c784;
    }
    :host-context(.dark-theme) .status-badge.status--inactive, :host-context(.dark-theme) .status-badge.status--out-of-stock {
      background: rgba(229, 115, 115, 0.2);
      color: #e57373;
    }
    :host-context(.dark-theme) .status-badge.status--low-stock {
      background: rgba(255, 183, 77, 0.2);
      color: #ffb74d;
    }
    @media (max-width: 600px) {
      .data-view-toolbar {
        flex-direction: column;
        align-items: stretch;
      }
      .data-view-toggle {
        justify-content: flex-end;
      }
    }
  `]
})
export class DataViewComponent implements OnInit {
  @Input({ required: true }) pageName!: string;
  @Input() data: any[] = [];
  @Input() cardFields: DataViewCardField[] = [];
  @Input() actions: DataViewAction[] = [];
  
  @Output() actionClicked = new EventEmitter<{ actionId: string, item: any }>();
  @Output() cardClicked = new EventEmitter<any>();
  @ContentChild('customCardField') customCardField!: TemplateRef<any>;

  viewMode = signal<'table' | 'card'>('table');

  ngOnInit() {
    this.loadPreference();
  }

  getFieldValue(item: any, field: DataViewCardField): any {
    if (field.valueFn) {
      return field.valueFn(item);
    }
    return item[field.key];
  }

  onAction(actionId: string, item: any) {
    this.actionClicked.emit({ actionId, item });
  }

  onCardContentClick(item: any) {
    if (this.cardClicked.observed) {
      this.cardClicked.emit(item);
    }
  }

  onViewChange(mode: 'table' | 'card') {
    this.viewMode.set(mode);
    this.savePreference(mode);
  }

  private loadPreference() {
    try {
      const stored = localStorage.getItem(`inv-view-pref-${this.pageName}`);
      if (stored === 'table' || stored === 'card') {
        this.viewMode.set(stored);
      }
    } catch {
      // ignore
    }
  }

  private savePreference(mode: 'table' | 'card') {
    try {
      localStorage.setItem(`inv-view-pref-${this.pageName}`, mode);
    } catch {
      // ignore
    }
  }
}
