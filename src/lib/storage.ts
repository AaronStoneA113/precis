import * as yaml from 'js-yaml';
import { type AISettings, DEFAULT_AI_SETTINGS, type ResumeData, SAMPLE_RESUME } from '../types/resume';

const DB_NAME = 'precis-local-db';
const DB_VERSION = 1;
const STORE_RESUMES = 'resumes';
const STORE_SETTINGS = 'settings';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_RESUMES)) {
        db.createObjectStore(STORE_RESUMES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function listResumes(): Promise<ResumeData[]> {
  try {
    const db = await openDB();
    const items = await new Promise<ResumeData[]>((resolve, reject) => {
      const tx = db.transaction(STORE_RESUMES, 'readonly');
      const store = tx.objectStore(STORE_RESUMES);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result ?? []);
      req.onerror = () => reject(req.error);
    });
    if (items.length === 0) {
      await saveResume(SAMPLE_RESUME);
      return [SAMPLE_RESUME];
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch {
    return [SAMPLE_RESUME];
  }
}

export async function saveResume(resume: ResumeData): Promise<void> {
  const db = await openDB();
  const payload: ResumeData = { ...resume, updatedAt: new Date().toISOString() };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESUMES, 'readwrite');
    const store = tx.objectStore(STORE_RESUMES);
    const req = store.put(payload);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteResume(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_RESUMES, 'readwrite');
    const store = tx.objectStore(STORE_RESUMES);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadAISettings(): Promise<AISettings> {
  try {
    const db = await openDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const store = tx.objectStore(STORE_SETTINGS);
      const req = store.get('ai-settings');
      req.onsuccess = () => resolve(req.result?.value ?? DEFAULT_AI_SETTINGS);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

export async function saveAISettings(settings: AISettings): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    const store = tx.objectStore(STORE_SETTINGS);
    const req = store.put({ key: 'ai-settings', value: settings });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export function exportResumeAsJSON(resume: ResumeData): string {
  return JSON.stringify(resume, null, 2);
}

export function exportResumeAsYAML(resume: ResumeData): string {
  return yaml.dump(resume, { lineWidth: 100 });
}

export function parseImportedResume(raw: string, filename: string, targetId = 'default-resume'): ResumeData {
  const parsed = filename.endsWith('.yaml') || filename.endsWith('.yml')
    ? (yaml.load(raw) as Partial<ResumeData>)
    : (JSON.parse(raw) as Partial<ResumeData>);

  if (!parsed || typeof parsed !== 'object' || !parsed.basics) {
    throw new Error('Invalid resume format: missing basics section.');
  }

  return {
    ...SAMPLE_RESUME,
    ...parsed,
    id: targetId,
    updatedAt: new Date().toISOString(),
  };
}
