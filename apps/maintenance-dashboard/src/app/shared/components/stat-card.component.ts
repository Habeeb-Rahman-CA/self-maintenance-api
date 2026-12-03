import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  template: `
    <div class="stat-card">
      <div class="stat-value">{{ value }}</div>
      <div class="stat-label">{{ label }}</div>
      <div *ngIf="change !== undefined" class="stat-change" [class]="'change-' + (change >= 0 ? 'up' : 'down')">
        <span>{{ change >= 0 ? '+' : '' }}{{ change }}%</span>
      </div>
    </div>
  `,
  styles: [`
    .stat-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.04);
    }
    .stat-value {
      font-size: 28px;
      font-weight: 700;
      color: #1a1a1a;
    }
    .stat-label {
      font-size: 13px;
      color: #6b7280;
      font-weight: 500;
    }
    .stat-change {
      font-size: 12px;
      font-weight: 600;
    }
    .change-up { color: #155724; }
    .change-down { color: #721c24; }
  `],
})
export class StatCardComponent {
  @Input() value!: string | number;
  @Input() label!: string;
  @Input() change?: number;
}
