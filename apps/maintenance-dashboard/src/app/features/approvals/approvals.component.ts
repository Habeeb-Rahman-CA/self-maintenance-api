import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-approvals',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent, LoadingSpinnerComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Approvals</h1>
        <p class="page-subtitle">Pending recovery action approvals</p>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading approvals..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="content-card">
        <app-data-table
          [columns]="approvalColumns"
          [data]="pendingApprovals"
          [rowActions]="['Approve', 'Reject']"
          (rowAction)="onApprovalAction($event)"
        ></app-data-table>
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
    .content-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
    }
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
  `],
})
export class ApprovalsComponent implements OnInit {
  private api = inject(ApiService);

  pendingApprovals: any[] = [];
  loading = true;
  approvalColumns = ['action', 'riskLevel', 'requestedBy', 'requestedAt'];

  ngOnInit(): void {
    this.loadApprovals();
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
        this.loading = false;
      },
      error: () => {
        this.pendingApprovals = [
          { action: 'restart_worker', riskLevel: 'high', requestedBy: 'admin', requestedAt: '2024-01-15 10:30:00' },
          { action: 'scale_worker_replicas', riskLevel: 'medium', requestedBy: 'operator', requestedAt: '2024-01-15 10:15:00' },
        ];
        this.loading = false;
      },
    });
  }

  onApprovalAction(event: { row: any; action: string }): void {
    console.log(`${event.action} approval for:`, event.row.action);
  }
}
