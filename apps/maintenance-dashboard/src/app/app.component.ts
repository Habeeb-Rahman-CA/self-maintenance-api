import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { AuthService } from './core/auth/auth.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, CommonModule],
  template: `
    <div class="app-shell">
      <aside *ngIf="authService.isAuthenticated()" class="sidebar">
        <div class="sidebar-brand">
          <div class="brand-icon">M</div>
          <div class="brand-name">Bilet Maintenance</div>
        </div>
        <nav class="sidebar-nav">
          <a
            *ngFor="let item of navItems"
            [routerLink]="item.path"
            routerLinkActive="active"
            class="nav-item"
          >
            <span class="nav-icon">{{ item.icon }}</span>
            <span class="nav-label">{{ item.label }}</span>
          </a>
        </nav>
        <div class="sidebar-footer">
          <div class="user-info">
            <div class="user-name">{{ authService.user?.username }}</div>
            <div class="user-role">{{ authService.user?.role }}</div>
          </div>
          <button class="btn-logout" (click)="logout()">Logout</button>
        </div>
      </aside>
      <div class="app-content">
        <header *ngIf="authService.isAuthenticated()" class="app-header">
          <div class="header-title">Bilet Maintenance Dashboard</div>
          <div class="header-actions">
            <button class="btn-header" (click)="logout()">Logout</button>
          </div>
        </header>
        <main class="app-main">
          <router-outlet></router-outlet>
        </main>
      </div>
    </div>
  `,
  styles: [`
    .app-shell {
      display: flex;
      height: 100vh;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .sidebar {
      width: 260px;
      background: #1a1a2e;
      color: #ffffff;
      display: flex;
      flex-direction: column;
      flex-shrink: 0;
    }
    .sidebar-brand {
      padding: 20px;
      display: flex;
      align-items: center;
      gap: 12px;
      border-bottom: 1px solid #2d2d44;
    }
    .brand-icon {
      width: 32px;
      height: 32px;
      background: #1a73e8;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 16px;
    }
    .brand-name {
      font-size: 16px;
      font-weight: 700;
    }
    .sidebar-nav {
      padding: 20px 0;
      flex: 1;
      overflow-y: auto;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 20px;
      color: #a0a0b8;
      text-decoration: none;
      font-size: 14px;
      font-weight: 500;
      border-left: 3px solid transparent;
      transition: all 0.2s;
    }
    .nav-item:hover {
      background: #2d2d44;
      color: #ffffff;
    }
    .nav-item.active {
      background: #e8f0fe;
      color: #1a73e8;
      border-left-color: #1a73e8;
    }
    .nav-icon {
      width: 20px;
      text-align: center;
    }
    .sidebar-footer {
      padding: 20px;
      border-top: 1px solid #2d2d44;
    }
    .user-info {
      margin-bottom: 16px;
    }
    .user-name {
      font-size: 14px;
      font-weight: 600;
      color: #ffffff;
    }
    .user-role {
      font-size: 12px;
      color: #a0a0b8;
      text-transform: uppercase;
    }
    .btn-logout {
      width: 100%;
      padding: 10px;
      background: transparent;
      color: #a0a0b8;
      border: 1px solid #2d2d44;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-logout:hover {
      background: #2d2d44;
      color: #ffffff;
    }
    .app-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      background: #f5f7fa;
    }
    .app-header {
      height: 64px;
      background: #ffffff;
      border-bottom: 1px solid #e1e4e8;
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 24px;
      flex-shrink: 0;
    }
    .header-title {
      font-size: 18px;
      font-weight: 600;
      color: #1a1a2e;
    }
    .header-actions {
      display: flex;
      gap: 12px;
    }
    .btn-header {
      padding: 8px 16px;
      border: 1px solid #e1e4e8;
      border-radius: 6px;
      background: #ffffff;
      color: #374151;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-header:hover {
      background: #f8f9fa;
    }
    .app-main {
      flex: 1;
      padding: 24px;
      overflow-y: auto;
    }
  `],
})
export class AppComponent {
  readonly navItems = [
    { label: 'Overview', path: '/overview', icon: 'D' },
    { label: 'Applications', path: '/applications', icon: 'A' },
    { label: 'Monitoring', path: '/monitoring', icon: 'M' },
    { label: 'Incident Center', path: '/incidents', icon: 'I' },
    { label: 'Diagnostics', path: '/diagnostics', icon: 'X' },
    { label: 'AI Insights', path: '/ai-insights', icon: 'AI' },
    { label: 'Recovery Center', path: '/recovery', icon: 'R' },
    { label: 'Approvals', path: '/approvals', icon: 'P' },
    { label: 'Reports', path: '/reports', icon: 'R' },
    { label: 'Settings', path: '/settings', icon: 'S' },
  ];

  constructor(public authService: AuthService) {}

  logout(): void {
    this.authService.logout();
  }
}
