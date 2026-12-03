import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-incidents',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent, LoadingSpinnerComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <div>
          <h1 class="page-title">Incident Center</h1>
          <p class="page-subtitle">Monitor, investigate, and resolve incidents</p>
        </div>
        <button class="btn-primary" (click)="refresh()">Refresh</button>
      </div>

      <div class="filters">
        <select [(ngModel)]="filterStatus" class="filter-select">
          <option value="">All Status</option>
          <option value="open">Open</option>
          <option value="investigating">Investigating</option>
          <option value="awaiting_approval">Awaiting Approval</option>
          <option value="recovering">Recovering</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select [(ngModel)]="filterSeverity" class="filter-select">
          <option value="">All Severity</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading incidents..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="content-card">
        <app-data-table
          [columns]="incidentColumns"
          [data]="filteredIncidents"
          [rowActions]="['Details', 'Diagnose']"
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
    .filters {
      display: flex;
      gap: 12px;
      margin-bottom: 24px;
    }
    .filter-select {
      padding: 8px 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      background: #ffffff;
      font-size: 13px;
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
export class IncidentsComponent implements OnInit {
  private api = inject(ApiService);

  incidents: any[] = [];
  filteredIncidents: any[] = [];
  loading = true;
  filterStatus = '';
  filterSeverity = '';

  incidentColumns = ['title', 'severity', 'status', 'occurrenceCount', 'firstSeenAt'];

  ngOnInit(): void {
    this.loadIncidents();
  }

  loadIncidents(): void {
    this.api.getIncidents({ limit: 50 }).subscribe({
      next: (result) => {
        this.incidents = result.incidents;
        this.applyFilters();
        this.loading = false;
      },
    });
  }

  applyFilters(): void {
    this.filteredIncidents = this.incidents.filter((inc: any) => {
      const statusMatch = !this.filterStatus || inc.status === this.filterStatus;
      const severityMatch = !this.filterSeverity || inc.severity === this.filterSeverity;
      return statusMatch && severityMatch;
    });
  }

  refresh(): void {
    this.loading = true;
    this.loadIncidents();
  }

  onRowAction(event: { row: any; action: string }): void {
    if (event.action === 'Details') {
      console.log('View details for:', event.row.id);
    } else if (event.action === 'Diagnose') {
      console.log('Diagnose incident:', event.row.id);
    }
  }
}
