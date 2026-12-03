import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatCardComponent } from '../../shared/components/stat-card.component';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, StatCardComponent, StatusBadgeComponent, DataTableComponent],
  template: `
    <div class="dashboard">
      <h1 class="page-title">Overview</h1>
      <p class="page-subtitle">System health and incident overview</p>

      <div class="stats-grid">
        <app-stat-card [label]="'Total Applications'" [value]="stats.totalApplications"></app-stat-card>
        <app-stat-card [label]="'Healthy'" [value]="stats.healthyApplications" [change]="5"></app-stat-card>
        <app-stat-card [label]="'Degraded'" [value]="stats.degradedApplications" [change]="-2"></app-stat-card>
        <app-stat-card [label]="'Unhealthy'" [value]="stats.unhealthyApplications" [change]="1"></app-stat-card>
        <app-stat-card [label]="'Open Incidents'" [value]="stats.openIncidents" [change]="-3"></app-stat-card>
        <app-stat-card [label]="'Pending Approvals'" [value]="stats.pendingApprovals" [change]="2"></app-stat-card>
      </div>

      <div class="dashboard-grid">
        <div class="dashboard-card">
          <h3 class="card-title">Application Health</h3>
          <app-data-table
            [columns]="healthColumns"
            [data]="healthData"
            [rowActions]="['View']"
          ></app-data-table>
        </div>

        <div class="dashboard-card">
          <h3 class="card-title">Recent Incidents</h3>
          <app-data-table
            [columns]="incidentColumns"
            [data]="recentIncidents"
            [rowActions]="['View', 'Diagnose']"
          ></app-data-table>
        </div>

        <div class="dashboard-card">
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
    .dashboard {
      max-width: 1400px;
      margin: 0 auto;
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
      margin-bottom: 32px;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 32px;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
      gap: 24px;
    }
    .dashboard-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .card-title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a2e;
      margin: 0;
    }
  `],
})
export class DashboardComponent implements OnInit {
  private api = inject(ApiService);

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

  healthColumns = ['name', 'status', 'instanceCount', 'incidentCount'];
  incidentColumns = ['title', 'severity', 'status', 'occurrenceCount'];
  approvalColumns = ['action', 'riskLevel', 'requestedBy', 'requestedAt'];

  ngOnInit(): void {
    this.loadData();
  }

  private loadData(): void {
    this.api.getApplications().subscribe({
      next: (apps: any[]) => {
        this.stats.totalApplications = apps.length;
        this.stats.healthyApplications = apps.filter(a => a.instanceCount > 0).length;
        this.healthData = apps.map(a => ({
          name: a.name,
          status: 'healthy',
          instanceCount: a.instanceCount,
          incidentCount: a.incidentCount,
        }));
      },
    });

    this.api.getIncidents({ limit: 10 }).subscribe({
      next: (result: any) => {
        this.stats.totalIncidents = result.total;
        this.stats.openIncidents = result.incidents.filter((i: any) => i.status === 'open').length;
        this.stats.criticalIncidents = result.incidents.filter((i: any) => i.severity === 'critical').length;
        this.recentIncidents = result.incidents.slice(0, 5);
      },
    });

    this.api.getPendingApprovals().subscribe({
      next: (approvals: any[]) => {
        this.stats.pendingApprovals = approvals.length;
        this.pendingApprovals = approvals.slice(0, 5).map((a: any) => ({
          action: a.action,
          riskLevel: a.riskLevel,
          requestedBy: a.requestedBy,
          requestedAt: a.requestedAt,
        }));
      },
    });
  }
}
