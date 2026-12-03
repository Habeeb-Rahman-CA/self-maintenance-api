import { Component } from '@angular/core';

@Component({
  selector: 'app-login',
  standalone: true,
  template: `
    <div class="login-page">
      <div class="login-card">
        <div class="login-header">
          <div class="brand-icon">M</div>
          <h2>Bilet Maintenance</h2>
          <p>Sign in to your account</p>
        </div>
        <form class="login-form" (ngSubmit)="onLogin()">
          <div class="form-group">
            <label>Username</label>
            <input type="text" [(ngModel)]="credentials.username" name="username" required placeholder="Enter username" />
          </div>
          <div class="form-group">
            <label>Password</label>
            <input type="password" [(ngModel)]="credentials.password" name="password" required placeholder="Enter password" />
          </div>
          <button type="submit" class="btn-login">Sign In</button>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .login-page {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .login-card {
      background: #ffffff;
      border-radius: 12px;
      box-shadow: 0 10px 40px rgba(0,0,0,0.2);
      padding: 40px;
      width: 400px;
    }
    .login-header {
      text-align: center;
      margin-bottom: 32px;
    }
    .brand-icon {
      width: 48px;
      height: 48px;
      background: #1a73e8;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      font-size: 20px;
      margin-bottom: 16px;
    }
    .login-header h2 {
      font-size: 24px;
      font-weight: 700;
      color: #1a1a2e;
      margin: 0 0 8px 0;
    }
    .login-header p {
      font-size: 14px;
      color: #6b7280;
      margin: 0;
    }
    .login-form {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .form-group {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .form-group label {
      font-size: 13px;
      font-weight: 500;
      color: #374151;
    }
    .form-group input {
      padding: 10px 14px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 14px;
      box-sizing: border-box;
    }
    .form-group input:focus {
      outline: none;
      border-color: #1a73e8;
    }
    .btn-login {
      width: 100%;
      padding: 12px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 15px;
      font-weight: 600;
      cursor: pointer;
      margin-top: 8px;
    }
    .btn-login:hover {
      background: #1557b0;
    }
  `],
})
export class LoginComponent {
  credentials = { username: '', password: '' };

  onLogin(): void {
    if (this.credentials.username && this.credentials.password) {
      // Simple login - just redirect
      window.location.href = '/overview';
    }
  }
}
