import { Component, Input, Output, EventEmitter } from '@angular/core';
import { StatusBadgeComponent } from './status-badge.component';

@Component({
  selector: 'app-data-table',
  standalone: true,
  imports: [StatusBadgeComponent],
  template: `
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th *ngFor="let col of columns">{{ col }}</th>
            <th class="actions">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let row of data">
            <td *ngFor="let col of columns">
              <ng-container [ngSwitch]="col">
                <span *ngSwitchCase="'status'" [appStatusBadge]="row[col]"></span>
                <span *ngSwitchCase="'severity'" [appStatusBadge]="row[col]"></span>
                <span *ngSwitchDefault>{{ row[col] }}</span>
              </ng-container>
            </td>
            <td class="actions">
              <button *ngIf="rowActions?.length" (click)="rowAction.emit({ row, action: rowActions[0] })" class="btn btn-sm btn-primary">
                {{ rowActions[0] }}
              </button>
              <button *ngIf="rowActions?.length > 1" (click)="rowAction.emit({ row, action: rowActions[1] })" class="btn btn-sm btn-outline">
                {{ rowActions[1] }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  `,
  styles: [`
    .table-container {
      overflow-x: auto;
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      padding: 12px 16px;
      text-align: left;
      border-bottom: 1px solid #e1e4e8;
    }
    th {
      background: #f8f9fa;
      font-weight: 600;
      font-size: 12px;
      text-transform: uppercase;
      color: #6b7280;
    }
    td {
      font-size: 13px;
      color: #374151;
    }
    tr:hover {
      background: #f8f9fa;
    }
    .actions {
      display: flex;
      gap: 8px;
    }
    .btn {
      padding: 6px 12px;
      border: 1px solid transparent;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-primary {
      background: #1a73e8;
      color: #ffffff;
    }
    .btn-primary:hover {
      background: #1557b0;
    }
    .btn-outline {
      background: #ffffff;
      color: #1a73e8;
      border-color: #1a73e8;
    }
    .btn-outline:hover {
      background: #e8f0fe;
    }
  `],
})
export class DataTableComponent {
  @Input() columns: string[] = [];
  @Input() data: any[] = [];
  @Input() rowActions: string[] = [];
  @Output() rowAction = new EventEmitter<{ row: any; action: string }>();
}
