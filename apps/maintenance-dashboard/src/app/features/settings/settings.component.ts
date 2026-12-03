import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">Settings</h1>
        <p class="page-subtitle">System configuration and preferences</p>
      </div>

      <div class="settings-grid">
        <div class="settings-card">
          <h3 class="card-title">General Settings</h3>
          <div class="setting-item">
            <label class="setting-label">Application Name</label>
            <input type="text" class="setting-input" value="Bilet Self-Maintenance" />
          </div>
          <div class="setting-item">
            <label class="setting-label">Default Timezone</label>
            <select class="setting-select">
              <option>UTC</option>
              <option>America/New_York</option>
              <option>Europe/London</option>
              <option>Asia/Tokyo</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">Session Timeout</label>
            <input type="number" class="setting-input" value="30" /> minutes
          </div>
        </div>

        <div class="settings-card">
          <h3 class="card-title">AI Configuration</h3>
          <div class="setting-item">
            <label class="setting-label">AI Provider</label>
            <select class="setting-select">
              <option>Ollama (Local)</option>
              <option>OpenAI</option>
              <option>Anthropic</option>
            </select>
          </div>
          <div class="setting-item">
            <label class="setting-label">Model</label>
            <input type="text" class="setting-input" value="llama3.1:8b" />
          </div>
          <div class="setting-item">
            <label class="setting-label">Require Human Review</label>
            <input type="checkbox" class="setting-checkbox" checked />
          </div>
          <div class="setting-item">
            <label class="setting-label">Cache TTL (seconds)</label>
            <input type="number" class="setting-input" value="3600" />
          </div>
        </div>

        <div class="settings-card">
          <h3 class="card-title">Notifications</h3>
          <div class="setting-item">
            <label class="setting-label">Email Alerts</label>
            <input type="checkbox" class="setting-checkbox" checked />
          </div>
          <div class="setting-item">
            <label class="setting-label">Slack Integration</label>
            <input type="checkbox" class="setting-checkbox" />
          </div>
          <div class="setting-item">
            <label class="setting-label">PagerDuty Integration</label>
            <input type="checkbox" class="setting-checkbox" />
          </div>
          <div class="setting-item">
            <label class="setting-label">Alert Severity Threshold</label>
            <select class="setting-select">
              <option>Low</option>
              <option>Medium</option>
              <option>High</option>
              <option>Critical</option>
            </select>
          </div>
        </div>
      </div>

      <div class="action-bar">
        <button class="btn-save">Save Changes</button>
        <button class="btn-cancel">Cancel</button>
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
    .settings-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(350px, 1fr));
      gap: 24px;
      margin-bottom: 32px;
    }
    .settings-card {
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
    .setting-item {
      margin-bottom: 16px;
    }
    .setting-label {
      display: block;
      font-size: 13px;
      font-weight: 500;
      color: #374151;
      margin-bottom: 6px;
    }
    .setting-input, .setting-select {
      width: 100%;
      padding: 8px 12px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 13px;
      box-sizing: border-box;
    }
    .setting-checkbox {
      margin-right: 8px;
    }
    .action-bar {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
    }
    .btn-save {
      padding: 10px 24px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-save:hover {
      background: #1557b0;
    }
    .btn-cancel {
      padding: 10px 24px;
      background: #ffffff;
      color: #374151;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-cancel:hover {
      background: #f8f9fa;
    }
  `],
})
export class SettingsComponent implements OnInit {
  ngOnInit(): void {}
}
