export type IncidentSeverity = 'low' | 'medium' | 'high' | 'critical';

export type IncidentStatus =
  | 'open'
  | 'investigating'
  | 'awaiting_approval'
  | 'recovering'
  | 'resolved'
  | 'closed';

export type IncidentSource = 'sdk' | 'engine' | 'dashboard' | 'system';

export type TimelineEventType =
  | 'signal_detected'
  | 'status_changed'
  | 'assigned'
  | 'resolved'
  | 'reopened'
  | 'note_added'
  | 'severity_changed';

export interface IncidentInput {
  applicationId: string;
  instanceId?: string;
  traceId?: string;
  fingerprint?: string;
  title: string;
  description?: string;
  severity?: IncidentSeverity;
  source?: IncidentSource;
  metadata?: Record<string, unknown>;
}

export interface IncidentUpdateInput {
  title?: string;
  description?: string;
  severity?: IncidentSeverity;
  status?: IncidentStatus;
  assignedTo?: string;
  resolutionNotes?: string;
  resolvedAt?: Date | null;
  closedAt?: Date | null;
  metadata?: Record<string, unknown>;
}

export interface IncidentTimelineInput {
  incidentId: string;
  eventType: TimelineEventType;
  title: string;
  description?: string;
  actor?: string;
  metadata?: Record<string, unknown>;
}

export interface FingerprintInput {
  applicationId: string;
  fingerprint: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface IncidentSummary {
  id: string;
  applicationId: string;
  instanceId?: string;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  source: IncidentSource;
  firstSeenAt: Date;
  lastSeenAt: Date;
  occurrenceCount: number;
  assignedTo?: string;
  traceId?: string;
  fingerprint?: string;
  updatedAt: Date;
}

export interface IncidentDetail extends IncidentSummary {
  resolutionNotes?: string;
  timeline: IncidentTimelineEntry[];
  errorGroups: ErrorGroupSummary[];
  relatedTraces: RelatedTrace[];
  recurrenceInfo?: RecurrenceInfo;
}

export interface IncidentTimelineEntry {
  id: string;
  eventType: TimelineEventType;
  title: string;
  description?: string;
  actor?: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface ErrorGroupSummary {
  id: string;
  fingerprint: string;
  title: string;
  message: string;
  count: number;
  firstSeen: Date;
  lastSeen: Date;
}

export interface RelatedTrace {
  traceId: string;
  spanId?: string;
  eventType: string;
  title: string;
  timestamp: Date;
}

export interface RecurrenceInfo {
  recurrenceCount: number;
  previousIncidentId: string;
  previousIncidentTitle: string;
  detectedAt: Date;
}

export interface CreateIncidentFromSignalInput {
  applicationId: string;
  instanceId?: string;
  traceId?: string;
  fingerprint: string;
  title: string;
  description?: string;
  severity: IncidentSeverity;
  signalData: Record<string, unknown>;
}

export interface SignalGroupingResult {
  shouldCreateNew: boolean;
  existingIncidentId?: string;
  fingerprintId?: string;
  reason: string;
}
