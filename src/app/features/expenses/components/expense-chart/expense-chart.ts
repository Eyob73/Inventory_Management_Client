import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  ViewChild,
  input,
} from '@angular/core';
import Chart, { ChartConfiguration } from 'chart.js/auto';

export interface ExpenseChartPoint {
  label: string;
  value: number;
  color?: string;
}

@Component({
  selector: 'app-expense-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="exp-chart-box" [style.height.px]="height()">
      @if (points().length === 0) {
        <div class="exp-chart-empty">No data for the selected period.</div>
      } @else {
        <canvas #canvas></canvas>
      }
    </div>
  `,
  styles: [`
    .exp-chart-box {
      position: relative;
      width: 100%;
      min-width: 0;
      overflow: hidden;
    }
    .exp-chart-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 100%;
      color: var(--slate);
      font-size: 0.875rem;
    }
  `],
})
export class ExpenseChartComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('canvas') canvasRef?: ElementRef<HTMLCanvasElement>;

  readonly type = input<'line' | 'bar' | 'doughnut'>('line');
  readonly points = input<ExpenseChartPoint[]>([]);
  readonly label = input<string>('Amount');
  readonly height = input<number>(260);
  readonly color = input<string>('#41674b');

  private chart: Chart | null = null;

  ngAfterViewInit(): void {
    this.render();
  }

  ngOnChanges(): void {
    queueMicrotask(() => this.render());
  }

  ngOnDestroy(): void {
    this.chart?.destroy();
  }

  private render(): void {
    const canvas = this.canvasRef?.nativeElement;
    if (!canvas) {
      this.chart?.destroy();
      this.chart = null;
      return;
    }

    this.chart?.destroy();
    const styles = getComputedStyle(document.documentElement);
    const ink = styles.getPropertyValue('--ink').trim() || '#181d19';
    const slate = styles.getPropertyValue('--slate').trim() || '#424842';
    const border = styles.getPropertyValue('--border').trim() || '#e5eae5';

    const pts = this.points();
    const palette = [
      '#41674b', '#0e8c7f', '#2563eb', '#d97706', '#dc2626',
      '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#ea580c',
      '#4338ca', '#14b8a6', '#ca8a04', '#475569',
    ];

    const chartType = this.type();
    const config: ChartConfiguration = chartType === 'doughnut'
      ? ({
          type: 'doughnut',
          data: {
            labels: pts.map((p) => p.label),
            datasets: [{
              label: this.label(),
              data: pts.map((p) => p.value),
              backgroundColor: pts.map((p, i) => p.color || palette[i % palette.length]),
              borderWidth: 2,
              borderColor: styles.getPropertyValue('--surface').trim() || '#fff',
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '62%',
            plugins: {
              legend: { position: 'bottom', labels: { color: slate, boxWidth: 12 } },
            },
          },
        } as ChartConfiguration<'doughnut'> as unknown as ChartConfiguration)
      : ({
          type: chartType,
          data: {
            labels: pts.map((p) => p.label),
            datasets: [{
              label: this.label(),
              data: pts.map((p) => p.value),
              borderColor: this.color(),
              backgroundColor: chartType === 'line' ? `${this.color()}22` : pts.map((p) => p.color || this.color()),
              fill: chartType === 'line',
              tension: 0.35,
              borderRadius: chartType === 'bar' ? 8 : 0,
              pointRadius: 3,
            }],
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
            },
            scales: {
              x: { ticks: { color: slate }, grid: { display: false } },
              y: {
                beginAtZero: true,
                ticks: { color: slate },
                grid: { color: border },
              },
            },
            interaction: { intersect: false, mode: 'index' },
          },
        } as unknown as ChartConfiguration);

    // Apply label color safely
    if (config.options?.plugins?.tooltip) {
      config.options.plugins.tooltip.titleColor = ink;
    }

    this.chart = new Chart(canvas, config);
  }
}
