import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';

@Component({
  selector: 'app-applications',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Application Management</h1>
          <p class="page-subtitle">Registered applications and their instances</p>
        </div>
        <button class="btn-primary" (click)="refresh()">Refresh</button>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading applications..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="content-card">
        <app-data-table
          [columns]="appColumns"
          [data]="applications"
          [rowActions]="['Details']"
          (rowAction)="onRowAction($event)"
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
      display: flex;
      justify-content: space-between;
      align-items: center;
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
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
    .content-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
    }
  `],
})
export class ApplicationsComponent implements OnInit {
  private api = inject(ApiService);

  applications: any[] = [];
  loading = true;
  appColumns = ['name', 'environment', 'instanceCount', 'incidentCount', 'status'];

  ngOnInit(): void {
    this.loadApplications();
  }

  loadApplications(): void {
    this.api.getApplications().subscribe({
      next: (apps: any[]) => {
        this.applications = apps.map(a => ({
          name: a.name,
          environment: a.environment,
          instanceCount: a.instanceCount,
          incidentCount: a.incidentCount,
          status: 'active',
        }));
        this.loading = false;
      },
    });
  }

  refresh(): void {
    this.loading = true;
    this.loadApplications();
  }

  onRowAction(event: { row: any; action: string }): void {
    console.log(`${event.action} for application:`, event.row.name);
  }
}
