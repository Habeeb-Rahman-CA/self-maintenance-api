import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-status-badge',
  standalone: true,
  template: `
    <span class="status-badge" [class]="'badge-' + status">
      {{ status }}
    </span>
  `,
  styles: [`
    .status-badge {
      display: inline-flex;
      align-items: center;
      padding: 4px 10px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .badge-healthy { background: #d4edda; color: #155724; }
    .badge-degraded { background: #fff3cd; color: #856404; }
    .badge-unhealthy { background: #f8d7da; color: #721c24; }
    .badge-unknown { background: #e2e3e5; color: #383d41; }
    .badge-open { background: #f8d7da; color: #721c24; }
    .badge-investigating { background: #fff3cd; color: #856404; }
    .badge-awaiting_approval { background: #cce5ff; color: #004085; }
    .badge-recovering { background: #cce5ff; color: #004085; }
    .badge-resolved { background: #d4edda; color: #155724; }
    .badge-closed { background: #e2e3e5; color: #383d41; }
    .badge-active { background: #d4edda; color: #155724; }
    .badge-inactive { background: #e2e3e5; color: #383d41; }
    .badge-pending { background: #fff3cd; color: #856404; }
    .badge-approved { background: #d4edda; color: #155724; }
    .badge-rejected { background: #f8d7da; color: #721c24; }
    .badge-executing { background: #cce5ff; color: #004085; }
    .badge-executed { background: #d4edda; color: #155724; }
    .badge-failed { background: #f8d7da; color: #721c24; }
    .badge-expired { background: #e2e3e5; color: #383d41; }
    .severity-low { background: #d4edda; color: #155724; }
    .severity-medium { background: #fff3cd; color: #856404; }
    .severity-high { background: #f8d7da; color: #721c24; }
    .severity-critical { background: #721c24; color: #ffffff; }
  `],
})
export class StatusBadgeComponent {
  @Input() status!: string;
}
