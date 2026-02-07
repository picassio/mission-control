/**
 * Documents Hook
 * 
 * TanStack Query hooks for document management.
 * Documents are files created by agents in their workspaces.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { documentKeys, type DocumentFilters } from '../lib/queryKeys';
import type { Document } from '../lib/database.types';

const API_URL = import.meta.env.VITE_AGENT_API_URL || 'http://localhost:3002';
const STALE_TIME = 60_000; // 1 minute
const STALE_TIME_LONG = 300_000; // 5 minutes (content changes less often)

// ============================================================================
// API Functions
// ============================================================================

interface DocumentsResponse {
  documents: DocumentWithAgent[];
  total: number;
  limit: number;
  offset: number;
}

interface DocumentWithAgent extends Document {
  agents?: {
    id: string;
    name: string;
    avatar_emoji: string;
  } | null;
}

interface ScanResult {
  agent: string;
  file: string;
  title: string;
  status: 'new' | 'existing';
}

interface ScanResponse {
  success: boolean;
  scanned: number;
  new: number;
  existing: number;
  registered: number;
  results: ScanResult[];
}

async function getAuthHeaders(): Promise<HeadersInit> {
  // Get auth token from localStorage (set by Supabase auth)
  const token = localStorage.getItem('sb-access-token');
  if (token) {
    return { 'Authorization': `Bearer ${token}` };
  }
  
  // Try to get from supabase session
  try {
    const { supabase } = await import('../lib/supabase');
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.access_token) {
      return { 'Authorization': `Bearer ${session.access_token}` };
    }
  } catch {
    // Ignore
  }
  
  return {};
}

async function fetchDocuments(filters: DocumentFilters): Promise<DocumentsResponse> {
  const params = new URLSearchParams();
  if (filters.agentId) params.set('agent_id', filters.agentId);
  if (filters.taskId) params.set('task_id', filters.taskId);
  if (filters.type) params.set('type', filters.type);
  if (filters.search) params.set('search', filters.search);

  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/documents?${params}`, { headers });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch documents' }));
    throw new Error(error.error || 'Failed to fetch documents');
  }
  
  return response.json();
}

async function fetchDocument(id: string): Promise<DocumentWithAgent> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/documents/${id}`, { headers });
  
  if (!response.ok) {
    throw new Error('Failed to fetch document');
  }
  
  return response.json();
}

async function fetchDocumentContent(id: string): Promise<string> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/documents/${id}/content`, { headers });
  
  if (!response.ok) {
    throw new Error('Failed to fetch content');
  }
  
  return response.text();
}

async function scanDocuments(agentName?: string, autoRegister = false): Promise<ScanResponse> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/documents/scan`, {
    method: 'POST',
    headers: { 
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ agent_name: agentName, auto_register: autoRegister }),
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to scan' }));
    throw new Error(error.error || 'Failed to scan');
  }
  
  return response.json();
}

async function deleteDocument(id: string): Promise<void> {
  const headers = await getAuthHeaders();
  const response = await fetch(`${API_URL}/api/documents/${id}`, {
    method: 'DELETE',
    headers,
  });
  
  if (!response.ok) {
    throw new Error('Failed to delete document');
  }
}

// ============================================================================
// Hooks
// ============================================================================

/**
 * Fetch list of documents with optional filters
 */
export function useDocuments(filters: DocumentFilters = {}) {
  return useQuery({
    queryKey: documentKeys.list(filters),
    queryFn: () => fetchDocuments(filters),
    staleTime: STALE_TIME,
  });
}

/**
 * Fetch documents for a specific task
 */
export function useTaskDocuments(taskId: string) {
  return useQuery({
    queryKey: documentKeys.byTask(taskId),
    queryFn: () => fetchDocuments({ taskId }),
    enabled: !!taskId,
    staleTime: STALE_TIME,
  });
}

/**
 * Fetch documents for a specific agent
 */
export function useAgentDocuments(agentId: string) {
  return useQuery({
    queryKey: documentKeys.byAgent(agentId),
    queryFn: () => fetchDocuments({ agentId }),
    enabled: !!agentId,
    staleTime: STALE_TIME,
  });
}

/**
 * Fetch single document metadata
 */
export function useDocument(id: string) {
  return useQuery({
    queryKey: documentKeys.detail(id),
    queryFn: () => fetchDocument(id),
    enabled: !!id,
    staleTime: STALE_TIME,
  });
}

/**
 * Fetch document content (the actual file)
 */
export function useDocumentContent(id: string) {
  return useQuery({
    queryKey: documentKeys.content(id),
    queryFn: () => fetchDocumentContent(id),
    enabled: !!id,
    staleTime: STALE_TIME_LONG,
  });
}

/**
 * Scan workspaces for new documents
 */
export function useScanDocuments() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: ({ agentName, autoRegister = true }: { agentName?: string; autoRegister?: boolean }) => 
      scanDocuments(agentName, autoRegister),
    onSuccess: () => {
      // Invalidate all document queries to refresh the list
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
}

/**
 * Delete a document
 */
export function useDeleteDocument() {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (id: string) => deleteDocument(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentKeys.all });
    },
  });
}

// Export types
export type { DocumentWithAgent, ScanResult, ScanResponse, DocumentFilters };
