import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatCardComponent } from '../../shared/components/stat-card.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { MetricLineChartComponent } from '../../shared/charts/metric-line-chart.component';
import { IncidentPieChartComponent } from '../../shared/charts/incident-pie-chart.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { SseService } from '../../shared/services/sse.service';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [
    CommonModule,
    StatCardComponent,
    StatusBadgeComponent,
    DataTableComponent,
    MetricLineChartComponent,
    IncidentPieChartComponent,
    LoadingSpinnerComponent,
  ],
  template: `
    <div class="overview-page">
      <div class="page-header">
        <h1 class="page-title">Overview</h1>
        <p class="page-subtitle">System health and incident overview</p>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading dashboard data..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="stats-grid">
        <app-stat-card [label]="'Total Applications'" [value]="stats.totalApplications" [change]="5"></app-stat-card>
        <app-stat-card [label]="'Healthy'" [value]="stats.healthyApplications" [change]="5"></app-stat-card>
        <app-stat-card [label]="'Degraded'" [value]="stats.degradedApplications" [change]="-2"></app-stat-card>
        <app-stat-card [label]="'Unhealthy'" [value]="stats.unhealthyApplications" [change]="1"></app-stat-card>
        <app-stat-card [label]="'Open Incidents'" [value]="stats.openIncidents" [change]="-3"></app-stat-card>
        <app-stat-card [label]="'Pending Approvals'" [value]="stats.pendingApprovals" [change]="2"></app-stat-card>
      </div>

      <div *ngIf="!loading" class="dashboard-grid">
        <div class="card">
          <h3 class="card-title">Application Health</h3>
          <app-data-table
            [columns]="healthColumns"
            [data]="healthData"
            [rowActions]="['View']"
          ></app-data-table>
        </div>

        <div class="card">
          <h3 class="card-title">Incidents by Severity</h3>
          <app-incident-pie-chart [data]="severityData"></app-incident-pie-chart>
        </div>

        <div class="card wide">
          <h3 class="card-title">Response Time Trend</h3>
          <app-metric-line-chart
            [data]="responseTimeData"
            metricName="Response Time"
            unit="ms"
          ></app-metric-line-chart>
        </div>

        <div class="card">
          <h3 class="card-title">Recent Incidents</h3>
          <app-data-table
            [columns]="incidentColumns"
            [data]="recentIncidents"
            [rowActions]="['View', 'Diagnose']"
          ></app-data-table>
        </div>

        <div class="card">
          <h3 class="card-title">Pending Approvals</h3>
          <app-data-table
            [columns]="approvalColumns"
            [data]="pendingApprovals"
            [rowActions]="['Approve', 'Reject']"
          ></app-data-table>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .overview-page {
      max-width: 1400px;
      margin: 0 auto;
    }
    .page-header {
      margin-bottom: 24px;
    }
    .page-title {
      font-size: 28px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .page-subtitle {
      font-size: 14px;
      color: #6b7280;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 32px;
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
export class OverviewComponent implements OnInit {
  private api = inject(ApiService);
  private sse = inject(SseService);

  loading = true;
  stats = {
    totalApplications: 0,
    healthyApplications: 0,
    degradedApplications: 0,
    unhealthyApplications: 0,
    totalIncidents: 0,
    openIncidents: 0,
    criticalIncidents: 0,
    pendingApprovals: 0,
  };

  healthData: any[] = [];
  recentIncidents: any[] = [];
  pendingApprovals: any[] = [];

  severityData: Array<{ name: string; value: number }> = [];
  responseTimeData: Array<{ timestamp: string; value: number }> = [];

  healthColumns = ['name', 'status', 'instanceCount', 'incidentCount'];
  incidentColumns = ['title', 'severity', 'status', 'occurrenceCount'];
  approvalColumns = ['action', 'riskLevel', 'requestedBy', 'requestedAt'];

  ngOnInit(): void {
    this.loadData();
    this.setupSSE();
  }

  private loadData(): void {
    this.api.getApplications().subscribe({
      next: (apps) => {
        this.stats.totalApplications = apps.length;
        this.stats.healthyApplications = apps.filter(a => a.instanceCount > 0).length;
        this.healthData = apps.map(a => ({
          name: a.name,
          status: 'healthy',
          instanceCount: a.instanceCount,
          incidentCount: a.incidentCount,
        }));
      },
      complete: () => this.checkLoadingComplete(),
    });

    this.api.getIncidents({ limit: 50 }).subscribe({
      next: (result) => {
        this.stats.totalIncidents = result.total;
        this.stats.openIncidents = result.incidents.filter(i => i.status === 'open').length;
        this.stats.criticalIncidents = result.incidents.filter(i => i.severity === 'critical').length;
        this.recentIncidents = result.incidents.slice(0, 5);
        this.severityData = [
          { name: 'Low', value: result.incidents.filter(i => i.severity === 'low').length },
          { name: 'Medium', value: result.incidents.filter(i => i.severity === 'medium').length },
          { name: 'High', value: result.incidents.filter(i => i.severity === 'high').length },
          { name: 'Critical', value: result.incidents.filter(i => i.severity === 'critical').length },
        ];
      },
      complete: () => this.checkLoadingComplete(),
    });

    this.api.getPendingApprovals().subscribe({
      next: (approvals) => {
        this.stats.pendingApprovals = approvals.length;
        this.pendingApprovals = approvals.slice(0, 5).map(a => ({
          action: a.action,
          riskLevel: a.riskLevel,
          requestedBy: a.requestedBy,
          requestedAt: a.requestedAt,
        }));
      },
      complete: () => this.checkLoadingComplete(),
    });

    // Mock response time data
    const now = Date.now();
    this.responseTimeData = Array.from({ length: 20 }, (_, i) => ({
      timestamp: new Date(now - (19 - i) * 300000).toISOString(),
      value: Math.round(100 + Math.random() * 400),
    }));
  }

  private checkLoadingComplete(): void {
    // Simple check - mark as loaded after all subscriptions
    setTimeout(() => {
      this.loading = false;
    }, 500);
  }

  private setupSSE(): void {
    this.sse.connect();

    this.sse.onIncidentUpdate().subscribe((update) => {
      const idx = this.recentIncidents.findIndex(i => i.id === update.incidentId);
      if (idx >= 0) {
        this.recentIncidents[idx] = { ...this.recentIncidents[idx], status: update.status, severity: update.severity };
      }
    });

    this.sse.onHealthUpdate().subscribe((update) => {
      const idx = this.healthData.findIndex(h => h.name === update.applicationId);
      if (idx >= 0) {
        this.healthData[idx] = { ...this.healthData[idx], status: update.overallStatus };
      }
    });
  }
}
