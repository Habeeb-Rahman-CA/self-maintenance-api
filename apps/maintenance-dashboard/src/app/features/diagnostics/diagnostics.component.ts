import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';
import { DataTableComponent } from '../../shared/components/data-table.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
  selector: 'app-diagnostics',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DataTableComponent, LoadingSpinnerComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Diagnostics</h1>
        <p class="page-subtitle">Root-cause investigation and evidence analysis</p>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Loading diagnostics..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading" class="content-card">
        <h3 class="card-title">Diagnostic Results</h3>
        <app-data-table
          [columns]="diagColumns"
          [data]="diagnostics"
          [rowActions]="['View Evidence']"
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
    .card-title {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 16px;
    }
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
  `],
})
export class DiagnosticsComponent implements OnInit {
  private api = inject(ApiService);

  diagnostics: any[] = [];
  loading = true;
  diagColumns = ['incidentId', 'rootCause', 'confidence', 'status', 'provider'];

  ngOnInit(): void {
    this.loadDiagnostics();
  }

  loadDiagnostics(): void {
    // Mock diagnostic data
    this.diagnostics = [
      {
        incidentId: 'INC-001',
        rootCause: 'Database connection pool exhaustion',
        confidence: 0.87,
        status: 'completed',
        provider: 'database-failure',
      },
      {
        incidentId: 'INC-002',
        rootCause: 'Upstream service returning 503 errors',
        confidence: 0.72,
        status: 'completed',
        provider: 'external-api-failure',
      },
      {
        incidentId: 'INC-003',
        rootCause: 'Event loop lag causing slow responses',
        confidence: 0.91,
        status: 'completed',
        provider: 'performance-degradation',
      },
    ];
    this.loading = false;
  }

  onRowAction(event: { row: any; action: string }): void {
    console.log(`${event.action} for diagnostic:`, event.row.incidentId);
  }
}
