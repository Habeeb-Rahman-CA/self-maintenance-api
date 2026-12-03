import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-recovery',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent, LoadingSpinnerComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Recovery Center</h1>
        <p class="page-subtitle">Recovery operations, approvals, and execution history</p>
      </div>

      <div class="action-bar">
        <button class="btn-primary" (click)="loadActions()">Load Available Actions</button>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading recovery data..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="dashboard-grid">
        <div class="content-card">
          <h3 class="card-title">Available Recovery Actions</h3>
          <app-data-table
            [columns]="actionColumns"
            [data]="availableActions"
            [rowActions]="['Execute']"
          ></app-data-table>
        </div>

        <div class="content-card">
          <h3 class="card-title">Pending Approvals</h3>
          <app-data-table
            [columns]="approvalColumns"
            [data]="pendingApprovals"
            [rowActions]="['Approve', 'Reject']"
          ></app-data-table>
        </div>

        <div class="content-card">
          <h3 class="card-title">Execution History</h3>
          <app-data-table
            [columns]="executionColumns"
            [data]="executionHistory"
            [rowActions]="['View']"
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
    .action-bar {
      margin-bottom: 24px;
    }
    .btn-primary {
      padding: 8px 16px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-primary:hover {
      background: #1557b0;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 24px;
    }
    .content-card {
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
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
  `],
})
export class RecoveryComponent implements OnInit {
  private api = inject(ApiService);

  availableActions: any[] = [];
  pendingApprovals: any[] = [];
  executionHistory: any[] = [];
  loading = true;

  actionColumns = ['name', 'riskLevel', 'requiresApproval', 'timeoutSeconds'];
  approvalColumns = ['action', 'riskLevel', 'requestedBy', 'requestedAt'];
  executionColumns = ['action', 'status', 'executedAt'];

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loadActions();
    this.loadApprovals();
    this.loadHistory();
  }

  loadActions(): void {
    this.api.getRecoveryActions().subscribe({
      next: (actions) => {
        this.availableActions = actions.map((a: any) => ({
          name: a.name,
          description: a.description,
          riskLevel: a.riskLevel,
          requiresApproval: a.requiresApproval ? 'Yes' : 'No',
          timeoutSeconds: a.timeoutSeconds,
        }));
      },
      error: () => {
        // Fallback mock data
        this.availableActions = [
          { name: 'retry_failed_job', description: 'Retry a failed background job', riskLevel: 'low', requiresApproval: 'No', timeoutSeconds: 120 },
          { name: 'reconnect_redis', description: 'Reconnect to Redis cache', riskLevel: 'medium', requiresApproval: 'No', timeoutSeconds: 60 },
          { name: 'restart_worker', description: 'Restart a worker process', riskLevel: 'high', requiresApproval: 'Yes', timeoutSeconds: 300 },
          { name: 'activate_circuit_breaker', description: 'Activate circuit breaker', riskLevel: 'medium', requiresApproval: 'No', timeoutSeconds: 30 },
          { name: 'scale_worker_replicas', description: 'Scale worker replicas', riskLevel: 'medium', requiresApproval: 'Yes', timeoutSeconds: 600 },
        ];
      },
    });
  }

  loadApprovals(): void {
    this.api.getPendingApprovals().subscribe({
      next: (approvals) => {
        this.pendingApprovals = approvals.map((a: any) => ({
          action: a.action,
          riskLevel: a.riskLevel,
          requestedBy: a.requestedBy,
          requestedAt: a.requestedAt,
        }));
      },
      error: () => {
        this.pendingApprovals = [
          { action: 'restart_worker', riskLevel: 'high', requestedBy: 'admin', requestedAt: '2024-01-15 10:30:00' },
          { action: 'scale_worker_replicas', riskLevel: 'medium', requestedBy: 'operator', requestedAt: '2024-01-15 10:15:00' },
        ];
      },
    });
  }

  loadHistory(): void {
    this.executionHistory = [
      { action: 'retry_failed_job', status: 'executed', executedAt: '2024-01-15 10:30:00' },
      { action: 'restart_worker', status: 'approved', executedAt: '2024-01-15 09:15:00' },
      { action: 'reconnect_redis', status: 'pending', executedAt: '2024-01-15 08:45:00' },
    ];
    this.loading = false;
  }
}
