import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Application,
  ApplicationInstance,
  Incident,
  IncidentEvent,
  HealthStatus,
  MetricSnapshot,
  AIDiagnosis,
  RecoveryExecution,
  ApprovalRequest,
  DashboardStats,
  ApiResponse,
} from '../models/index';

const API_BASE = 'http://localhost:3000/api/v1';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private http = inject(HttpClient);

  // Applications
  getApplications(): Observable<Application[]> {
    return this.http.get<Application[]>(`${API_BASE}/applications`);
  }

  getApplication(id: string): Observable<Application> {
    return this.http.get<Application>(`${API_BASE}/applications/${id}`);
  }

  // Telemetry
  ingestTelemetry(payload: any): Observable<any> {
    return this.http.post(`${API_BASE}/telemetry`, payload);
  }

  // Monitoring
  recordMetrics(body: {
    applicationId: string;
    instanceId?: string;
    dataPoints: Array<{
      metricName: string;
      value: number;
      timestamp: string;
      tags?: Record<string, string>;
    }>;
  }): Observable<any> {
    return this.http.post(`${API_BASE}/monitoring/metrics`, body);
  }

  evaluateHealth(
    applicationId: string,
    instanceId?: string,
    windowSeconds?: number,
  ): Observable<any> {
    return this.http.post(`${API_BASE}/monitoring/evaluate`, {
      applicationId,
      instanceId,
      windowSeconds,
    });
  }

  getHealthStatus(
    applicationId: string,
    instanceId?: string,
  ): Observable<HealthStatus> {
    const params = new HttpParams().set('instanceId', instanceId ?? '');
    return this.http.get<HealthStatus>(
      `${API_BASE}/monitoring/health/${applicationId}`,
      { params },
    );
  }

  getMetricsHistory(
    applicationId: string,
    metricName: string,
    instanceId?: string,
    hours = 24,
  ): Observable<MetricSnapshot[]> {
    const params = new HttpParams()
      .set('instanceId', instanceId ?? '')
      .set('hours', hours.toString());
    return this.http.get<MetricSnapshot[]>(
      `${API_BASE}/monitoring/metrics/${applicationId}/${metricName}`,
      { params },
    );
  }

  // Incidents
  getIncidents(params?: {
    applicationId?: string;
    status?: string;
    severity?: string;
    page?: number;
    limit?: number;
  }): Observable<{ incidents: Incident[]; total: number }> {
    const httpParams = new HttpParams({
      fromObject: {
        ...(params?.applicationId ? { applicationId: params.applicationId } : {}),
        ...(params?.status ? { status: params.status } : {}),
        ...(params?.severity ? { severity: params.severity } : {}),
        ...(params?.page ? { page: params.page.toString() } : {}),
        ...(params?.limit ? { limit: params.limit.toString() } : {}),
      },
    });
    return this.http.get<{ incidents: Incident[]; total: number }>(
      `${API_BASE}/incidents`,
      { params: httpParams },
    );
  }

  getIncident(id: string): Observable<Incident> {
    return this.http.get<Incident>(`${API_BASE}/incidents/${id}`);
  }

  createIncident(body: {
    applicationId: string;
    instanceId?: string;
    title: string;
    description?: string;
    severity?: string;
    source?: string;
    fingerprint?: string;
    traceId?: string;
    metadata?: Record<string, unknown>;
  }): Observable<Incident> {
    return this.http.post<Incident>(`${API_BASE}/incidents`, body);
  }

  updateIncident(
    id: string,
    body: {
      title?: string;
      description?: string;
      severity?: string;
      status?: string;
      assignedTo?: string;
      resolutionNotes?: string;
    },
  ): Observable<Incident> {
    return this.http.patch<Incident>(`${API_BASE}/incidents/${id}`, body);
  }

  resolveIncident(
    id: string,
    resolutionNotes: string,
    actor?: string,
  ): Observable<Incident> {
    return this.http.post<Incident>(
      `${API_BASE}/incidents/${id}/resolve`,
      { resolutionNotes },
      { params: { actor: actor ?? '' } },
    );
  }

  closeIncident(id: string, actor?: string): Observable<Incident> {
    return this.http.post<Incident>(`${API_BASE}/incidents/${id}/close`, {}, { params: { actor: actor ?? '' } });
  }

  // Diagnostics
  diagnoseIncident(incidentId: string): Observable<any> {
    return this.http.post(`${API_BASE}/diagnostics/investigate/${incidentId}`, {});
  }

  getDiagnostics(incidentId: string): Observable<any[]> {
    return this.http.get<any[]>(`${API_BASE}/diagnostics/incident/${incidentId}`);
  }

  // Intelligence / AI
  aiDiagnose(incidentId: string): Observable<any> {
    return this.http.post(`${API_BASE}/intelligence/diagnose/${incidentId}`, {});
  }

  getAIDiagnosis(incidentId: string): Observable<AIDiagnosis[]> {
    return this.http.get<AIDiagnosis[]>(`${API_BASE}/intelligence/diagnosis/${incidentId}`);
  }

  // Recovery
  executeRecovery(body: {
    incidentId: string;
    applicationId: string;
    instanceId?: string;
    actionId: string;
    parameters: Record<string, unknown>;
    triggeredBy: string;
  }): Observable<any> {
    return this.http.post(`${API_BASE}/recovery/execute`, body);
  }

  approveRecovery(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Observable<any> {
    return this.http.post(`${API_BASE}/recovery/${executionId}/approve`, {
      approverId,
      comment,
    });
  }

  rejectRecovery(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Observable<any> {
    return this.http.post(`${API_BASE}/recovery/${executionId}/reject`, {
      approverId,
      comment,
    });
  }

  getRecoveryExecutions(incidentId: string): Observable<RecoveryExecution[]> {
    return this.http.get<RecoveryExecution[]>(
      `${API_BASE}/recovery/incident/${incidentId}`,
    );
  }

  getRecoveryActions(): Observable<any[]> {
    return this.http.get<any[]>(`${API_BASE}/recovery/actions`);
  }

  getPendingApprovals(applicationId?: string): Observable<ApprovalRequest[]> {
    const params = new HttpParams({
      fromObject: applicationId ? { applicationId } : {},
    });
    return this.http.get<ApprovalRequest[]>(
      `${API_BASE}/approvals/pending`,
      { params },
    );
  }

  getDashboardStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${API_BASE}/applications`).pipe(
      // We'll compute stats client-side for now
    ) as Observable<DashboardStats>;
  }

  getRules(): Observable<any[]> {
    return this.http.get<any[]>(`${API_BASE}/monitoring/rules`);
  }
}
