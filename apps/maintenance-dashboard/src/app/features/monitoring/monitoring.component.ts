import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { MetricLineChartComponent } from '../../shared/charts/metric-line-chart.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent, MetricLineChartComponent, LoadingSpinnerComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Monitoring</h1>
        <p class="page-subtitle">Real-time health metrics and rule evaluations</p>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading metrics..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="dashboard-grid">
        <div class="card">
          <h3 class="card-title">Health Status by Application</h3>
          <app-data-table
            [columns]="healthColumns"
            [data]="healthData"
            [rowActions]="['View']"
          ></app-data-table>
        </div>

        <div class="card wide">
          <h3 class="card-title">Metric Trends</h3>
          <app-metric-line-chart
            [data]="metricData"
            metricName="CPU Usage"
            unit="%"
          ></app-metric-line-chart>
        </div>

        <div class="card">
          <h3 class="card-title">Monitoring Rules</h3>
          <app-data-table
            [columns]="ruleColumns"
            [data]="rules"
            [rowActions]="['Edit']"
          ></app-data-table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1400px;
      margin: 0 auto;
    }
    .page-header {
      margin-bottom: 24px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .page-subtitle {
      font-size: 14px;
      color: #6b7280;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 24px;
    }
    .dashboard-grid .wide {
      grid-column: span 3;
    }
    .card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.04);
    }
    .card-title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a2e;
      margin: 0;
    }
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
  `],
})
export class MonitoringComponent implements OnInit {
  private api = inject(ApiService);

  loading = true;
  healthData: any[] = [];
  rules: any[] = [];
  metricData: Array<{ timestamp: string; value: number }> = [];

  healthColumns = ['name', 'status', 'category', 'lastEvaluated'];
  ruleColumns = ['name', 'category', 'threshold', 'status'];

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.api.getApplications().subscribe({
      next: (apps) => {
        this.healthData = apps.map((a, i) => ({
          name: a.name,
          status: i % 3 === 0 ? 'healthy' : i % 3 === 1 ? 'degraded' : 'unhealthy',
          category: 'api',
          lastEvaluated: new Date().toISOString(),
        }));
      },
    });

    this.api.getRules().subscribe({
      next: (rules) => {
        this.rules = rules.map((r: any) => ({
          name: r.ruleName || r.name,
          category: r.category,
          threshold: r.threshold,
          status: r.breached ? 'breached' : 'ok',
        }));
      },
    });

    const now = Date.now();
    this.metricData = Array.from({ length: 20 }, (_, i) => ({
      timestamp: new Date(now - (19 - i) * 300000).toISOString(),
      value: Math.round(30 + Math.random() * 50),
    }));

    setTimeout(() => { this.loading = false; }, 500);
  }
}
