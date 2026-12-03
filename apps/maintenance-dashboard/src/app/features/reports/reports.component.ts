import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Reports</h1>
        <p class="page-subtitle">View and export system reports</p>
      </div>

      <div class="content-card">
        <h3 class="card-title">Available Reports</h3>
        <div class="report-list">
          <div class="report-item">
            <div class="report-info">
              <div class="report-name">Incident Summary Report</div>
              <div class="report-desc">Monthly summary of all incidents, severity, and resolution times</div>
            </div>
            <button class="btn-export">Export PDF</button>
          </div>
          <div class="report-item">
            <div class="report-info">
              <div class="report-name">Uptime Report</div>
              <div class="report-desc">Application uptime and availability statistics</div>
            </div>
            <button class="btn-export">Export PDF</button>
          </div>
          <div class="report-item">
            <div class="report-info">
              <div class="report-name">Recovery Actions Report</div>
              <div class="report-desc">History of all recovery actions and their outcomes</div>
            </div>
            <button class="btn-export">Export PDF</button>
          </div>
          <div class="report-item">
            <div class="report-info">
              <div class="report-name">AI Diagnosis Accuracy Report</div>
              <div class="report-desc">Accuracy and confidence metrics for AI diagnoses</div>
            </div>
            <button class="btn-export">Export PDF</button>
          </div>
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
      margin-bottom: 20px;
    }
    .report-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .report-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px;
      border: 1px solid #e1e4e8;
      border-radius: 8px;
    }
    .report-name {
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .report-desc {
      font-size: 13px;
      color: #6b7280;
    }
    .btn-export {
      padding: 8px 16px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-export:hover {
      background: #1557b0;
    }
  `],
})
export class ReportsComponent implements OnInit {
  ngOnInit(): void {}
}
