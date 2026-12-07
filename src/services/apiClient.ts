import { auth } from '../firebase/config.ts';
import type { ExtractedKnowledge, QuizQuestion } from '../types/handover.ts';

async function buildHeaders(isJson = true): Promise<HeadersInit> {
  const headers: Record<string, string> = {};
  if (isJson) {
    headers['Content-Type'] = 'application/json';
  }
  const currentUser = auth.currentUser;
  if (currentUser) {
    const token = await currentUser.getIdToken();
    headers['Authorization'] = `Bearer ${token}`;
  } else {
    headers['X-Demo-Mode'] = 'true';
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export async function checkApiHealth(): Promise<{
  status: string;
  geminiConfigured: boolean;
  firebaseConfigured: boolean;
}> {
  const res = await fetch('/api/health');
  return handleResponse(res);
}

export async function extractDocumentWithAI(params: {
  file?: File;
  textContent?: string;
  fileName?: string;
  notes?: string;
}): Promise<{ fileName: string; fileType: string; extraction: ExtractedKnowledge }> {
  const headers = await buildHeaders(false);
  if (params.file) {
    const formData = new FormData();
    formData.append('file', params.file);
    if (params.notes) formData.append('notes', params.notes);
    const res = await fetch('/api/ai/extract-document', {
      method: 'POST',
      headers,
      body: formData,
    });
    return handleResponse(res);
  }

  const res = await fetch('/api/ai/extract-document', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      textContent: params.textContent || '',
      fileName: params.fileName || 'Handover_Notes.txt',
      notes: params.notes || '',
    }),
  });
  return handleResponse(res);
}

export async function analyzeHandoverGapsWithAI(payload: Record<string, unknown>): Promise<{
  executiveSummary: string;
  gaps: Array<{
    title: string;
    description: string;
    severity: 'High' | 'Medium' | 'Low';
    assignedOwner?: string;
    recommendation: string;
  }>;
  recommendedLearningActions: string[];
}> {
  const headers = await buildHeaders(true);
  const res = await fetch('/api/ai/analyze-gaps', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function generateQuizWithAI(payload: Record<string, unknown>): Promise<{
  questions: QuizQuestion[];
}> {
  const headers = await buildHeaders(true);
  const res = await fetch('/api/ai/generate-quiz', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}

export async function askAssistantWithAI(params: {
  question: string;
  language: 'en' | 'kn';
  handoverContext: Record<string, unknown>;
}): Promise<{
  answer: string;
  grounded: boolean;
  sourceReferences: string[];
}> {
  const headers = await buildHeaders(true);
  const res = await fetch('/api/ai/assistant', {
    method: 'POST',
    headers,
    body: JSON.stringify(params),
  });
  return handleResponse(res);
}

export async function explainDependencyRiskWithAI(payload: Record<string, unknown>): Promise<{
  headline: string;
  explanation: string;
  affectedTasks: string[];
  mitigationSteps: string[];
  sourceNote: string;
}> {
  const headers = await buildHeaders(true);
  const res = await fetch('/api/ai/dependency-risk', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  return handleResponse(res);
}
