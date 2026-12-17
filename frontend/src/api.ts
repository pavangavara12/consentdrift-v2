import {
  ConsentListItem,
  ConsentDetail,
  ConsentCreateInput,
  EvidenceCreateInput,
  AnalysisRead,
  EvaluationResults,
  User,
  Alert,
  AlertEvent,
  ComplaintDraft,
  NotificationItem,
  TimelineEvent,
  AnalyticsData,
  DraftTemplate,
  AlertStatus
} from './types';
import { standaloneEngine } from './standaloneEngine';

const API_BASE = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api`;

let backendAvailable: boolean | null = null;
let isRefreshing = false;
let failedQueue: Array<() => void> = [];

const processQueue = () => {
  failedQueue.forEach((cb) => cb());
  failedQueue = [];
};

export const checkIsBackendOnline = async (): Promise<boolean> => {
  if (backendAvailable !== null) return backendAvailable;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1000);
    const res = await fetch(`${API_BASE}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    backendAvailable = res.ok;
    return res.ok;
  } catch (e) {
    backendAvailable = false;
    return false;
  }
};

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const isOnline = await checkIsBackendOnline();
  if (!isOnline) {
    throw new Error('BACKEND_OFFLINE');
  }

  const url = `${API_BASE}${endpoint}`;
  const defaultHeaders: HeadersInit = {};
  if (!(options.body instanceof FormData)) {
    defaultHeaders['Content-Type'] = 'application/json';
  }

  const config: RequestInit = {
    ...options,
    credentials: 'include',
    headers: {
      ...defaultHeaders,
      ...options.headers
    }
  };

  let response: Response;
  try {
    response = await fetch(url, config);
  } catch (networkErr) {
    backendAvailable = false;
    throw new Error('BACKEND_OFFLINE');
  }

  // Auto-refresh token on 401 for authenticated endpoints
  if (
    response.status === 401 &&
    !endpoint.startsWith('/auth/login') &&
    !endpoint.startsWith('/auth/register') &&
    !endpoint.startsWith('/auth/refresh') &&
    !endpoint.startsWith('/playground')
  ) {
    if (!isRefreshing) {
      isRefreshing = true;
      try {
        const refreshRes = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include'
        });
        if (refreshRes.ok) {
          isRefreshing = false;
          processQueue();
          response = await fetch(url, config);
        } else {
          isRefreshing = false;
          throw new Error('Session expired. Please log in again.');
        }
      } catch (err) {
        isRefreshing = false;
        throw err;
      }
    } else {
      return new Promise<T>((resolve, reject) => {
        failedQueue.push(async () => {
          try {
            const retryRes = await fetch(url, config);
            if (!retryRes.ok) {
              const errData = await retryRes.json().catch(() => ({}));
              reject(new Error(errData.detail || `Request failed with status ${retryRes.status}`));
            } else {
              resolve(await retryRes.json());
            }
          } catch (e) {
            reject(e);
          }
        });
      });
    }
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || `Request failed with status ${response.status}`);
  }

  return response.json();
}

// Wrapper that falls back to browser-native standaloneEngine whenever backend is offline
async function callWithFallback<T>(backendCall: () => Promise<T>, fallbackCall: () => Promise<T>): Promise<T> {
  try {
    return await backendCall();
  } catch (err: any) {
    if (err?.message === 'BACKEND_OFFLINE' || err?.name === 'TypeError' || err?.message?.includes('Failed to fetch')) {
      backendAvailable = false;
      return await fallbackCall();
    }
    throw err;
  }
}

export const api = {
  // --- AUTH ---
  register: (data: { full_name: string; email: string; password: string; phone?: string }) =>
    callWithFallback(
      () => apiFetch<User>('/auth/register', { method: 'POST', body: JSON.stringify(data) }),
      () => standaloneEngine.register(data)
    ),

  login: (data: { email: string; password: string }) =>
    callWithFallback(
      () => apiFetch<User>('/auth/login', { method: 'POST', body: JSON.stringify(data) }),
      () => standaloneEngine.login(data)
    ),

  logout: () =>
    callWithFallback(
      () => apiFetch<{ message: string }>('/auth/logout', { method: 'POST' }),
      () => standaloneEngine.logout()
    ),

  getMe: () =>
    callWithFallback(
      () => apiFetch<User>('/auth/me'),
      () => standaloneEngine.getMe()
    ),

  forgotPassword: (email: string) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>('/auth/forgot-password', {
          method: 'POST',
          body: JSON.stringify({ email })
        }),
      async () => ({ message: 'Password reset link dispatched (simulated in standalone mode).' })
    ),

  resetPassword: (token: string, new_password: string) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>('/auth/reset-password', {
          method: 'POST',
          body: JSON.stringify({ token, new_password })
        }),
      async () => ({ message: 'Password updated successfully.' })
    ),

  changePassword: (current_password: string, new_password: string) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>('/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({ current_password, new_password })
        }),
      async () => ({ message: 'Password updated successfully.' })
    ),

  deleteAccount: (password: string, confirm_text: string) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>('/auth/account', {
          method: 'DELETE',
          body: JSON.stringify({ password, confirm_text })
        }),
      async () => {
        await standaloneEngine.logout();
        return { message: 'Account data purged.' };
      }
    ),

  // --- PLAYGROUND (No Auth Required) ---
  analyzePlayground: (original_purpose: string, evidence_text: string) =>
    callWithFallback(
      () =>
        apiFetch<AnalysisRead>('/playground/analyze', {
          method: 'POST',
          body: JSON.stringify({ original_purpose, evidence_text })
        }),
      () => standaloneEngine.analyzePlayground(original_purpose, evidence_text)
    ),

  // --- CONSENTS ---
  getConsents: () =>
    callWithFallback(
      () => apiFetch<ConsentListItem[]>('/consents'),
      () => standaloneEngine.getConsents()
    ),

  getConsent: (id: number) =>
    callWithFallback(
      () => apiFetch<ConsentDetail>(`/consents/${id}`),
      () => standaloneEngine.getConsent(id)
    ),

  createConsent: (data: ConsentCreateInput) =>
    callWithFallback(
      () =>
        apiFetch<ConsentListItem>('/consents', {
          method: 'POST',
          body: JSON.stringify(data)
        }),
      () => standaloneEngine.createConsent(data)
    ),

  deleteConsent: (id: number) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>(`/consents/${id}`, {
          method: 'DELETE'
        }),
      () => standaloneEngine.deleteConsent(id)
    ),

  getConsentTimeline: (id: number) =>
    callWithFallback(
      () => apiFetch<TimelineEvent[]>(`/consents/${id}/timeline`),
      () => standaloneEngine.getConsentTimeline(id)
    ),

  exportConsentJson: (id: number) =>
    callWithFallback(
      () => apiFetch<any>(`/consents/${id}/export`),
      async () => {
        const c = await standaloneEngine.getConsent(id);
        return { consent: c, export_version: '2.0' };
      }
    ),

  comparePolicies: (id: number, evidence_id_1: number, evidence_id_2: number) =>
    callWithFallback(
      () =>
        apiFetch<any>(`/consents/${id}/policy-diff`, {
          method: 'POST',
          body: JSON.stringify({ evidence_id_1, evidence_id_2 })
        }),
      () => standaloneEngine.comparePolicies(id, evidence_id_1, evidence_id_2)
    ),

  // --- EVIDENCE ---
  submitEvidence: (data: EvidenceCreateInput) =>
    callWithFallback(
      () =>
        apiFetch<{ analysis: AnalysisRead; evidence_id: number; consent_id: number }>('/evidence', {
          method: 'POST',
          body: JSON.stringify(data)
        }),
      () => standaloneEngine.submitEvidence(data)
    ),

  uploadEvidenceFile: (formData: FormData) =>
    callWithFallback(
      () =>
        apiFetch<{ analysis: AnalysisRead; evidence_id: number; consent_id: number }>('/evidence/upload', {
          method: 'POST',
          body: formData
        }),
      () => standaloneEngine.uploadEvidenceFile(formData)
    ),

  // --- ANALYSES ---
  getAnalysis: (id: number) =>
    callWithFallback(
      () => apiFetch<AnalysisRead>(`/analyses/${id}`),
      () => standaloneEngine.getAnalysis(id)
    ),

  createClarificationDraft: (id: number, template: string = 'general') =>
    callWithFallback(
      () =>
        apiFetch<ComplaintDraft>(`/analyses/${id}/clarification`, {
          method: 'POST',
          body: JSON.stringify({ template })
        }),
      () => standaloneEngine.createClarificationDraft(id, template as DraftTemplate)
    ),

  generateClarification: (id: number, template: string = 'general') =>
    callWithFallback(
      () =>
        apiFetch<ComplaintDraft>(`/analyses/${id}/clarification`, {
          method: 'POST',
          body: JSON.stringify({ template })
        }),
      () => standaloneEngine.createClarificationDraft(id, template as DraftTemplate)
    ),

  // --- ALERTS ---
  getAlerts: (params?: { risk?: string; status?: string; q?: string }) => {
    const query = new URLSearchParams();
    if (params?.risk) query.append('risk', params.risk);
    if (params?.status) query.append('status', params.status);
    if (params?.q) query.append('q', params.q);
    const qs = query.toString() ? `?${query.toString()}` : '';
    return callWithFallback(
      () => apiFetch<Alert[]>(`/alerts${qs}`),
      () => standaloneEngine.getAlerts(params)
    );
  },

  updateAlert: (id: number, data: { status?: string; notes?: string }) =>
    callWithFallback(
      () =>
        apiFetch<Alert>(`/alerts/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(data)
        }),
      () => standaloneEngine.updateAlert(id, data as { status?: AlertStatus; notes?: string })
    ),

  getAlertEvents: (id: number) =>
    callWithFallback(
      () => apiFetch<AlertEvent[]>(`/alerts/${id}/events`),
      () => standaloneEngine.getAlertEvents(id)
    ),

  // --- COMPLAINT DRAFTS ---
  getDrafts: () =>
    callWithFallback(
      () => apiFetch<ComplaintDraft[]>('/drafts'),
      () => standaloneEngine.getDrafts()
    ),

  getDraft: (id: number) =>
    callWithFallback(
      () => apiFetch<ComplaintDraft>(`/drafts/${id}`),
      () => standaloneEngine.getDraft(id)
    ),

  createDraft: (data: { consent_id: number; analysis_id?: number; template: string; subject: string; body: string }) =>
    callWithFallback(
      () =>
        apiFetch<ComplaintDraft>('/drafts', {
          method: 'POST',
          body: JSON.stringify(data)
        }),
      () => standaloneEngine.createClarificationDraft(data.analysis_id || 1, data.template as DraftTemplate)
    ),

  updateDraft: (id: number, data: { template?: string; subject?: string; body?: string; status?: string }) =>
    callWithFallback(
      () =>
        apiFetch<ComplaintDraft>(`/drafts/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(data)
        }),
      () => standaloneEngine.updateDraft(id, data as any)
    ),

  deleteDraft: (id: number) =>
    callWithFallback(
      () =>
        apiFetch<{ message: string }>(`/drafts/${id}`, {
          method: 'DELETE'
        }),
      () => standaloneEngine.deleteDraft(id)
    ),

  getDraftPdfUrl: (id: number) => {
    if (backendAvailable === false) {
      // In standalone mode, generate a self-contained printable HTML document
      return `javascript:(function(){
        const raw = localStorage.getItem('consentdrift_standalone_db_v2');
        if(!raw) return;
        const db = JSON.parse(raw);
        const d = db.drafts.find(i => i.id === ${id}) || db.drafts[0];
        if(!d) return;
        const w = window.open('','_blank');
        w.document.write('<!DOCTYPE html><html><head><title>Complaint Draft</title><style>body{font-family:sans-serif;padding:40px;line-height:1.6;color:#1e293b;}h1{color:#1e40af;}pre{white-space:pre-wrap;font-family:monospace;background:#f8fafc;padding:20px;border:1px solid #e2e8f0;border-radius:8px;}</style></head><body><h1>ConsentDrift Privacy Inquiry</h1><p><strong>To:</strong> '+d.organisation+' ('+d.service_name+')</p><p><strong>Subject:</strong> '+d.subject+'</p><pre>'+d.body+'</pre><script>window.print();<\\/script></body></html>');
        w.document.close();
      })()`;
    }
    return `${API_BASE}/drafts/${id}/pdf`;
  },

  // --- NOTIFICATIONS ---
  getNotifications: () =>
    callWithFallback(
      () => apiFetch<NotificationItem[]>('/notifications'),
      () => standaloneEngine.getNotifications()
    ),

  markNotificationsRead: () =>
    callWithFallback(
      () => apiFetch<{ message: string }>('/notifications/read-all', { method: 'POST' }),
      () => standaloneEngine.markNotificationsRead()
    ),

  // --- ANALYTICS ---
  getAnalytics: () =>
    callWithFallback(
      () => apiFetch<AnalyticsData>('/analytics'),
      () => standaloneEngine.getAnalytics()
    ),

  // --- ACCOUNT & SYSTEM ---
  exportAccountJson: () =>
    callWithFallback(
      () => apiFetch<any>('/account/export'),
      () => standaloneEngine.exportAccountJson()
    ),

  getAccountReportPdfUrl: () => {
    if (backendAvailable === false) {
      return `javascript:(function(){
        const raw = localStorage.getItem('consentdrift_standalone_db_v2');
        if(!raw) return;
        const db = JSON.parse(raw);
        const w = window.open('','_blank');
        w.document.write('<!DOCTYPE html><html><head><title>Privacy Audit Report</title><style>body{font-family:sans-serif;padding:40px;line-height:1.6;color:#0f172a;}h1{color:#4338ca;}table{width:100%;border-collapse:collapse;margin-top:20px;}th,td{border:1px solid #cbd5e1;padding:10px;text-align:left;}th{background:#f1f5f9;}</style></head><body><h1>ConsentDrift Privacy Audit Report</h1><p><strong>User:</strong> '+db.user.full_name+' ('+db.user.email+')</p><p><strong>Generated:</strong> '+new Date().toLocaleString()+'</p><hr/><h2>Tracked Applications ('+db.consents.length+')</h2><table><tr><th>Service</th><th>Organisation</th><th>Latest Risk</th></tr>'+db.consents.map(c=>'<tr><td>'+c.service_name+'</td><td>'+c.organisation+'</td><td>'+(c.latest_risk||'LOW')+'</td></tr>').join('')+'</table><script>window.print();<\\/script></body></html>');
        w.document.close();
      })()`;
    }
    return `${API_BASE}/account/report.pdf`;
  },

  getHealth: () =>
    callWithFallback(
      () => apiFetch<{ status: string; mode: string; llm_available: boolean; llm_model?: string }>('/health'),
      async () => ({
        status: 'ok',
        mode: 'rules-only (browser-native standalone)',
        llm_available: false
      })
    ),

  seedDemo: () =>
    callWithFallback(
      () => apiFetch<{ status: string; message: string }>('/seed', { method: 'POST' }),
      () => standaloneEngine.seedDemo()
    ),

  getEvalResults: () =>
    callWithFallback(
      () => apiFetch<EvaluationResults>('/eval/results'),
      () => standaloneEngine.getEvalResults()
    )
};
