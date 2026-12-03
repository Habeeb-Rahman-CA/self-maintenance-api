import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';

export interface IncidentUpdate {
  incidentId: string;
  status: string;
  severity: string;
  title: string;
  updatedAt: string;
}

export interface HealthUpdate {
  applicationId: string;
  overallStatus: string;
  evaluatedAt: string;
}

export interface MetricUpdate {
  metricName: string;
  value: number;
  timestamp: string;
  tags?: Record<string, string>;
}

@Injectable({
  providedIn: 'root',
})
export class SseService {
  private eventSource: EventSource | null = null;
  private incidentUpdates$ = new Subject<IncidentUpdate>();
  private healthUpdates$ = new Subject<HealthUpdate>();
  private metricUpdates$ = new Subject<MetricUpdate>();

  connect(baseUrl: string = 'http://localhost:3000/api'): void {
    if (this.eventSource) {
      this.disconnect();
    }

    const sseUrl = `${baseUrl}/stream`;
    this.eventSource = new EventSource(sseUrl);

    this.eventSource.addEventListener('incident-update', (event: MessageEvent) => {
      const data = JSON.parse(event.data) as IncidentUpdate;
      this.incidentUpdates$.next(data);
    });

    this.eventSource.addEventListener('health-update', (event: MessageEvent) => {
      const data = JSON.parse(event.data) as HealthUpdate;
      this.healthUpdates$.next(data);
    });

    this.eventSource.addEventListener('metric-update', (event: MessageEvent) => {
      const data = JSON.parse(event.data) as MetricUpdate;
      this.metricUpdates$.next(data);
    });

    this.eventSource.onerror = (err) => {
      console.error('SSE Error:', err);
    };
  }

  disconnect(): void {
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  onIncidentUpdate(): Observable<IncidentUpdate> {
    return this.incidentUpdates$.asObservable();
  }

  onHealthUpdate(): Observable<HealthUpdate> {
    return this.healthUpdates$.asObservable();
  }

  onMetricUpdate(): Observable<MetricUpdate> {
    return this.metricUpdates$.asObservable();
  }

  isConnected(): boolean {
    return this.eventSource !== null && this.eventSource.readyState === EventSource.OPEN;
  }
}
