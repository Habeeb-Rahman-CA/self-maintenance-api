import { Component } from '@angular/core';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  template: `
    <div class="unauthorized-page">
      <div class="unauthorized-card">
        <div class="icon">🔒</div>
        <h2>Access Denied</h2>
        <p>You don't have permission to access this page.</p>
        <button class="btn-back" (click)="goBack()">Back to Dashboard</button>
      </div>
    </div>
  `,
  styles: [`
    .unauthorized-page {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: #f5f7fa;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .unauthorized-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 48px;
      text-align: center;
      max-width: 400px;
    }
    .icon {
      font-size: 64px;
      margin-bottom: 24px;
    }
    h2 {
      font-size: 24px;
      font-weight: 700;
      color: #1a1a2e;
      margin: 0 0 12px 0;
    }
    p {
      font-size: 14px;
      color: #6b7280;
      margin: 0 0 24px 0;
    }
    .btn-back {
      padding: 10px 24px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-back:hover {
      background: #1557b0;
    }
  `],
})
export class UnauthorizedComponent {
  goBack(): void {
    window.location.href = '/overview';
  }
}
