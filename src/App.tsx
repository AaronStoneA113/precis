import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Download,
  Upload,
  Printer,
  Sparkles,
  Plus,
  Trash2,
  RotateCcw,
  ExternalLink,
  Check,
  Settings2,
  Copy,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  Target,
  Pencil,
  ChevronDown,
  GripVertical,
  Sun,
  Moon,
  Heart,
  X,
} from 'lucide-react';
import {
  type AISettings,
  type AIProvider,
  DEFAULT_AI_SETTINGS,
  DEFAULT_SECTION_ORDER,
  type ResumeData,
  type ResumeTheme,
  SAMPLE_RESUME,
  type SectionKey,
} from './types/resume';
import {
  deleteResume,
  exportResumeAsJSON,
  exportResumeAsYAML,
  listResumes,
  loadAISettings,
  parseImportedResume,
  saveAISettings,
  saveResume,
} from './lib/storage';
import { fetchOpenAICompatibleModels, tailorBulletsWithAI, tailorSummaryWithAI } from './lib/ai';
import { analyzeATSKeywords } from './lib/ats';
import { parsePDFResume } from './lib/pdfImport';
import { PeriodPicker } from './components/PeriodPicker';
import { Tip } from './components/Tip';

const SECTION_LABELS: Record<SectionKey, string> = {
  summary: 'Summary',
  experience: 'Experience',
  education: 'Education',
  projects: 'Projects',
  skills: 'Skills',
  custom: 'Certifications',
};

function toHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

function moveArrayItem<T>(arr: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= arr.length) return arr;
  const next = [...arr];
  [next[idx], next[target]] = [next[target], next[idx]];
  return next;
}

export function App() {
  const [resumes, setResumes] = useState<ResumeData[]>([SAMPLE_RESUME]);
  const [activeId, setActiveId] = useState<string>(SAMPLE_RESUME.id);
  const [aiSettings, setAiSettings] = useState<AISettings>(DEFAULT_AI_SETTINGS);
  const [loaded, setLoaded] = useState(false);
  const [savedToast, setSavedToast] = useState(false);
  const [showAIModal, setShowAIModal] = useState(false);
  const [showATSModal, setShowATSModal] = useState(false);
  const [jobDesc, setJobDesc] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [tailoringExpId, setTailoringExpId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [customModels, setCustomModels] = useState<string[]>([]);
  const [fetchingModels, setFetchingModels] = useState(false);
  const [pageHeightPx, setPageHeightPx] = useState(0);
  const [density, setDensity] = useState<'standard' | 'compact'>('standard');
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [dragExpIdx, setDragExpIdx] = useState<number | null>(null);
  const [dragSectionIdx, setDragSectionIdx] = useState<number | null>(null);
  const [showLayoutEditor, setShowLayoutEditor] = useState(false);
  const [showUpiQr, setShowUpiQr] = useState(false);
  const [shellTheme, setShellTheme] = useState<'light' | 'dark'>(() =>
    localStorage.getItem('precis-shell-theme') === 'dark' ? 'dark' : 'light'
  );
  const [collapsedCards, setCollapsedCards] = useState<Record<string, boolean>>({});

  const toggleCard = (key: string) =>
    setCollapsedCards((prev) => ({ ...prev, [key]: !prev[key] }));

  useEffect(() => {
    localStorage.setItem('precis-shell-theme', shellTheme);
  }, [shellTheme]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLElement>(null);

  const resume = useMemo(
    () => resumes.find((r) => r.id === activeId) ?? resumes[0] ?? SAMPLE_RESUME,
    [resumes, activeId]
  );

  const setResume = (updater: ResumeData | ((prev: ResumeData) => ResumeData)) => {
    setResumes((prevList) =>
      prevList.map((item) => {
        if (item.id !== resume.id) return item;
        return typeof updater === 'function' ? updater(item) : updater;
      })
    );
  };

  useEffect(() => {
    Promise.all([listResumes(), loadAISettings()]).then(([list, s]) => {
      setResumes(list);
      setActiveId(list[0]?.id ?? SAMPLE_RESUME.id);
      setAiSettings(s);
      setLoaded(true);
    });
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(() => {
      saveResume(resume).then(() => {
        setSavedToast(true);
        setTimeout(() => setSavedToast(false), 1200);
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [resume, loaded]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAIModal(false);
        setShowATSModal(false);
        setShowDownloadMenu(false);
        setShowUpiQr(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!sheetRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setPageHeightPx(Math.round(entry.contentRect.height));
      }
    });
    observer.observe(sheetRef.current);
    return () => observer.disconnect();
  }, [resume]);

  const atsResult = useMemo(
    () => (jobDesc.trim() ? analyzeATSKeywords(resume, jobDesc) : null),
    [resume, jobDesc]
  );

  const sectionOrder = resume.sectionOrder ?? DEFAULT_SECTION_ORDER;
  const hiddenSections = new Set(resume.hiddenSections ?? []);

  const toggleSectionVisibility = (key: SectionKey) => {
    const next = new Set(hiddenSections);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    setResume((p) => ({ ...p, hiddenSections: Array.from(next) }));
  };

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    const idx = sectionOrder.indexOf(key);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= sectionOrder.length) return;
    const next = [...sectionOrder];
    [next[idx], next[target]] = [next[target], next[idx]];
    setResume((p) => ({ ...p, sectionOrder: next }));
  };

  const updateBasics = (field: keyof ResumeData['basics'], value: string) => {
    setResume((prev) => ({
      ...prev,
      basics: { ...prev.basics, [field]: value },
    }));
  };

  const handleDuplicateVariant = async () => {
    const label = prompt('Name for this tailored variant:', `${resume.title} (Tailored)`);
    if (!label) return;
    const copy: ResumeData = {
      ...structuredClone(resume),
      id: `resume-${Date.now()}`,
      title: label,
      updatedAt: new Date().toISOString(),
    };
    await saveResume(copy);
    setResumes((prev) => [copy, ...prev]);
    setActiveId(copy.id);
  };

  const handleDeleteVariant = async () => {
    if (resumes.length <= 1) return;
    if (!confirm(`Delete "${resume.title}"?`)) return;
    await deleteResume(resume.id);
    const remaining = resumes.filter((r) => r.id !== resume.id);
    setResumes(remaining);
    setActiveId(remaining[0].id);
  };

  const downloadFile = (content: string, filename: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingFile(true);
    try {
      const imported = file.name.toLowerCase().endsWith('.pdf')
        ? await parsePDFResume(file, resume.id)
        : parseImportedResume(await file.text(), file.name, resume.id);
      setResume(imported);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to import file.');
    } finally {
      setImportingFile(false);
      e.target.value = '';
    }
  };

  const handleTailorSummary = async () => {
    if (!jobDesc.trim()) return;
    setAiLoading(true);
    setAiError(null);
    try {
      await saveAISettings(aiSettings);
      const tailored = await tailorSummaryWithAI(resume, jobDesc, aiSettings);
      updateBasics('summary', tailored);
      setShowAIModal(false);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleTailorBullets = async (expId: string) => {
    if (!jobDesc.trim()) {
      setShowATSModal(true);
      return;
    }
    const exp = resume.experience.find((e) => e.id === expId);
    if (!exp) return;
    setTailoringExpId(expId);
    try {
      await saveAISettings(aiSettings);
      const nextBullets = await tailorBulletsWithAI(
        exp.role,
        exp.company,
        exp.highlights,
        jobDesc,
        aiSettings
      );
      if (nextBullets.length > 0) {
        setResume((p) => ({
          ...p,
          experience: p.experience.map((item) =>
            item.id === expId ? { ...item, highlights: nextBullets } : item
          ),
        }));
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to tailor bullets.');
    } finally {
      setTailoringExpId(null);
    }
  };

  // ~960px content height inside 11in Letter with 0.5in margins
  const fitsOnePage = pageHeightPx <= 980;

  const activePalette = shellTheme === 'dark' ? 'ink-clay' : 'sage-linen';

  return (
    <div
      data-palette={activePalette}
      className="shell-root min-h-screen lg:h-screen lg:overflow-hidden flex flex-col transition-colors"
    >
      {/* Top Editorial Bar */}
      <header className="shell-header no-print sticky top-0 z-20 border-b backdrop-blur">
        <div className="w-full px-6 sm:px-14 h-13 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/logo.svg"
              alt="Précis"
              className={`h-8 w-auto object-contain select-none ${
                shellTheme === 'dark' ? 'brightness-0 invert opacity-95' : ''
              }`}
            />
            <span
              style={{ backgroundColor: 'var(--shell-border)' }}
              className="hidden sm:inline-block w-px h-4 mx-0.5"
            />
            <Tip text="Switch resume variant" position="bottom">
              <select
                value={resume.id}
                onChange={(e) => setActiveId(e.target.value)}
                className="max-w-[170px] truncate text-xs font-medium px-2 py-1 rounded-md border border-slate-200 bg-white text-slate-700 cursor-pointer"
              >
                {resumes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title || 'Untitled'}
                  </option>
                ))}
              </select>
            </Tip>
            <Tip text="Rename current variant" position="bottom">
              <button
                type="button"
                onClick={() => {
                  const nextTitle = prompt('Rename resume variant:', resume.title);
                  if (nextTitle && nextTitle.trim()) {
                    setResume((p) => ({ ...p, title: nextTitle.trim() }));
                  }
                }}
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </Tip>
            <Tip text="Duplicate as new tailored variant" position="bottom">
              <button
                type="button"
                onClick={handleDuplicateVariant}
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </Tip>
            {resumes.length > 1 && (
              <Tip text="Delete current variant" position="bottom">
                <button
                  type="button"
                  onClick={handleDeleteVariant}
                  className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-400 hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </Tip>
            )}
            {savedToast && (
              <span className="hidden md:inline-flex items-center gap-1 text-xs text-emerald-700">
                <Check className="w-3.5 h-3.5" /> Saved
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setShowATSModal(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <Target className="w-3.5 h-3.5 shell-accent-text" />
              <span className="hidden sm:inline">ATS Match</span>
              {atsResult && (
                <span className="px-1.5 py-0.2 rounded shell-accent-pill font-semibold">
                  {atsResult.score}%
                </span>
              )}
            </button>

            <Tip
              text={shellTheme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
              position="bottom"
            >
              <button
                type="button"
                onClick={() => setShellTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                className="p-1.5 rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer shell-surface"
              >
                {shellTheme === 'dark' ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>
            </Tip>

            <Tip text="Bring Your Own Key (Gemini, OpenAI, Anthropic) or local Ollama" position="bottom">
              <button
                type="button"
                onClick={() => setShowAIModal(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-blue-200 bg-blue-50/70 text-blue-700 hover:bg-blue-100/70 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 shell-accent-text" />
                <span className="hidden sm:inline">Tailor AI</span>
                <span className="text-[10px] px-1 py-0.2 rounded shell-accent-pill font-semibold">
                  BYOK
                </span>
              </button>
            </Tip>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.json,.yaml,.yml"
              onChange={handleImport}
              className="hidden"
            />
            <Tip text="Import PDF, JSON, or YAML" position="bottom">
              <button
                type="button"
                disabled={importingFile}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {importingFile ? 'Importing...' : 'Import'}
                </span>
              </button>
            </Tip>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowDownloadMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
                <ChevronDown className="w-3 h-3 opacity-80" />
              </button>

              {showDownloadMenu && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setShowDownloadMenu(false)}
                  />
                  <div
                    className="shell-surface absolute right-0 mt-1.5 w-36 rounded-md border border-slate-200 bg-white shadow-lg py-1 z-30 text-xs text-slate-700"
                  >
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadMenu(false);
                      window.print();
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-slate-500" />
                    PDF (Print)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadMenu(false);
                      downloadFile(exportResumeAsJSON(resume), 'precis-resume.json', 'application/json');
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowDownloadMenu(false);
                      downloadFile(exportResumeAsYAML(resume), 'precis-resume.yaml', 'text/yaml');
                    }}
                    className="w-full px-3 py-1.5 text-left hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                    YAML
                  </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Editorial Definition Strip */}
      <div className="shell-strip no-print border-b">
        <div className="w-full px-6 sm:px-14 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <span
              className={`font-editorial italic text-sm font-medium ${
                shellTheme === 'dark' ? 'text-slate-100' : 'text-slate-900'
              }`}
            >
              précis
            </span>
            <span className="text-slate-400 font-mono text-[11px]">
              /preɪˈsiː/
            </span>
            <span className="italic text-slate-500">noun</span>
            <span className="text-slate-300">·</span>
            <span>a concise summary of essential points, statements, or facts.</span>
          </div>
          <span
            style={{ borderColor: 'var(--shell-border)' }}
            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${
              fitsOnePage
                ? 'shell-accent-pill'
                : 'bg-amber-50/90 text-amber-800'
            }`}
          >
            {fitsOnePage ? 'Fits 1 page' : 'Exceeds 1 page'} ({pageHeightPx}px)
          </span>
        </div>
      </div>

      {/* Main Split Workspace */}
      <main className="flex-1 min-h-0 w-full grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Structured Editor */}
        <section className="no-print lg:col-span-5 space-y-4 px-6 sm:pl-14 py-4 lg:pr-4 lg:h-full lg:overflow-y-auto">
          {/* Section Order & Visibility (collapsible single-line bar) */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg px-3.5 py-2.5 shadow-xs">
            <div
              onClick={() => setShowLayoutEditor((v) => !v)}
              className="flex items-center justify-between gap-2 cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-slate-500 hover:text-slate-800 whitespace-nowrap">
                <span>Layout &amp; Sections</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showLayoutEditor ? 'rotate-180' : ''
                  }`}
                />
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <Tip text="Click to cycle resume theme" position="bottom">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      const order: ResumeTheme[] = [
                        'editorial',
                        'serif',
                        'mono',
                        'minimal',
                        'swiss',
                        'executive',
                        'teal',
                      ];
                      const current = resume.theme ?? 'editorial';
                      const next = order[(order.indexOf(current) + 1) % order.length];
                      setResume((p) => ({ ...p, theme: next }));
                    }}
                    className="text-[11px] font-medium px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    {resume.theme === 'serif'
                      ? 'Serif'
                      : resume.theme === 'mono'
                      ? 'Mono'
                      : resume.theme === 'minimal'
                      ? 'Minimal'
                      : resume.theme === 'swiss'
                      ? 'Swiss'
                      : resume.theme === 'executive'
                      ? 'Executive'
                      : resume.theme === 'teal'
                      ? 'Teal'
                      : 'Editorial'}
                  </button>
                </Tip>
                <Tip text="Toggle page spacing density" position="bottom">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDensity((d) => (d === 'standard' ? 'compact' : 'standard'));
                    }}
                    className="text-[11px] font-medium px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 cursor-pointer whitespace-nowrap"
                  >
                    Density: {density === 'standard' ? 'Standard' : 'Compact'}
                  </button>
                </Tip>
              </div>
            </div>
            {showLayoutEditor && (
              <div className="flex flex-wrap gap-1.5 mt-2.5 pt-2.5 border-t border-slate-100">
                {sectionOrder.map((key, i) => {
                  const hidden = hiddenSections.has(key);
                  return (
                    <div
                      key={key}
                      draggable
                      onDragStart={() => setDragSectionIdx(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragSectionIdx === null || dragSectionIdx === i) return;
                        const next = [...sectionOrder];
                        const [moved] = next.splice(dragSectionIdx, 1);
                        next.splice(i, 0, moved);
                        setResume((p) => ({ ...p, sectionOrder: next }));
                        setDragSectionIdx(null);
                      }}
                      onDragEnd={() => setDragSectionIdx(null)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-xs cursor-grab active:cursor-grabbing transition-opacity ${
                        dragSectionIdx === i ? 'opacity-50' : ''
                      } ${
                        hidden
                          ? 'bg-slate-50 text-slate-400 border-slate-200'
                          : 'bg-blue-50/50 text-slate-800 border-blue-200/80'
                      }`}
                    >
                      <GripVertical className="w-3 h-3 text-slate-400 shrink-0" />
                      <Tip text={hidden ? 'Show section' : 'Hide section'}>
                        <button
                          type="button"
                          onClick={() => toggleSectionVisibility(key)}
                          className="cursor-pointer"
                        >
                          {hidden ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 shell-accent-text" />}
                        </button>
                      </Tip>
                      <span>{SECTION_LABELS[key]}</span>
                      <Tip text="Move up">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => moveSection(key, -1)}
                          className="disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                      </Tip>
                      <Tip text="Move down">
                        <button
                          type="button"
                          disabled={i === sectionOrder.length - 1}
                          onClick={() => moveSection(key, 1)}
                          className="disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </Tip>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Basics */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-3 shadow-xs">
            <div
              onClick={() => toggleCard('basics')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Basics</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.basics ? '-rotate-90' : ''
                  }`}
                />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm('Reset this resume to the Jane Doe sample?')) {
                    setResume({ ...SAMPLE_RESUME, id: resume.id, title: resume.title });
                  }
                }}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> Reset
              </button>
            </div>
            {!collapsedCards.basics && (
              <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Tip text="Enter your full name as it should appear on the resume header">
                <input
                  value={resume.basics.name}
                  onChange={(e) => updateBasics('name', e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
              <Tip text="Enter a professional email address (e.g. jane.doe@example.com)">
                <input
                  value={resume.basics.email}
                  onChange={(e) => updateBasics('email', e.target.value)}
                  placeholder="Email"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
              <Tip text="Numbers, +, (), -, and spaces only">
                <input
                  type="tel"
                  inputMode="tel"
                  value={resume.basics.phone}
                  onChange={(e) =>
                    updateBasics('phone', e.target.value.replace(/[^0-9+()-\s]/g, ''))
                  }
                  placeholder="Phone"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
              <Tip text="Enter your city and state/country, or 'Remote'">
                <input
                  value={resume.basics.location}
                  onChange={(e) => updateBasics('location', e.target.value)}
                  placeholder="Location"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
            </div>
            <Tip text="Enter your target role or professional tagline">
              <input
                value={resume.basics.headline}
                onChange={(e) => updateBasics('headline', e.target.value)}
                placeholder="Headline"
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </Tip>
            <div className="flex items-center gap-1.5">
              <input
                value={resume.basics.websiteLabel ?? ''}
                onChange={(e) =>
                  setResume((p) => ({
                    ...p,
                    basics: { ...p.basics, websiteLabel: e.target.value },
                  }))
                }
                placeholder="Label (e.g. Portfolio)"
                className="w-28 px-2 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
              <Tip text="Enter your primary portfolio, GitHub, or LinkedIn URL" className="flex-1">
                <input
                  value={resume.basics.website}
                  onChange={(e) => updateBasics('website', e.target.value)}
                  placeholder="Primary Website / URL"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
              <Tip text="Show only the label text in the preview (still links to the URL)">
                <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={Boolean(resume.basics.websiteLabelOnly)}
                    onChange={(e) =>
                      setResume((p) => ({
                        ...p,
                        basics: { ...p.basics, websiteLabelOnly: e.target.checked },
                      }))
                    }
                    className="rounded border-slate-300"
                  />
                  Label only
                </label>
              </Tip>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-500">
                  Additional Links (Portfolio, GitHub, LinkedIn)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setResume((p) => ({
                      ...p,
                      basics: {
                        ...p.basics,
                        links: [
                          ...(p.basics.links ?? []),
                          { id: `link-${Date.now()}`, label: '', url: '' },
                        ],
                      },
                    }))
                  }
                  className="inline-flex items-center gap-1 text-[11px] font-medium shell-accent-text hover:opacity-80 cursor-pointer"
                >
                  <Plus className="w-3 h-3" /> Add Link
                </button>
              </div>
              {(resume.basics.links ?? []).map((lnk, idx) => (
                <div key={lnk.id} className="flex items-center gap-1.5">
                  <input
                    value={lnk.label}
                    onChange={(e) => {
                      const next = [...(resume.basics.links ?? [])];
                      next[idx] = { ...lnk, label: e.target.value };
                      setResume((p) => ({ ...p, basics: { ...p.basics, links: next } }));
                    }}
                    placeholder="Label (e.g. GitHub)"
                    className="w-28 px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                  />
                  <input
                    value={lnk.url}
                    onChange={(e) => {
                      const next = [...(resume.basics.links ?? [])];
                      next[idx] = { ...lnk, url: e.target.value };
                      setResume((p) => ({ ...p, basics: { ...p.basics, links: next } }));
                    }}
                    placeholder="URL (e.g. github.com/janedoe)"
                    className="flex-1 px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                  />
                  <Tip text="Show only the label text in the preview (still links to the URL)">
                    <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={Boolean(lnk.labelOnly)}
                        onChange={(e) => {
                          const next = [...(resume.basics.links ?? [])];
                          next[idx] = { ...lnk, labelOnly: e.target.checked };
                          setResume((p) => ({ ...p, basics: { ...p.basics, links: next } }));
                        }}
                        className="rounded border-slate-300"
                      />
                      Label only
                    </label>
                  </Tip>
                  <Tip text="Remove link">
                    <button
                      type="button"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          basics: {
                            ...p.basics,
                            links: (p.basics.links ?? []).filter((item) => item.id !== lnk.id),
                          },
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </Tip>
                </div>
              ))}
            </div>
            <Tip text="Write 2–3 concise sentences highlighting your core strengths and experience">
              <textarea
                value={resume.basics.summary}
                onChange={(e) => updateBasics('summary', e.target.value)}
                rows={3}
                placeholder="Professional Summary"
                className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
              />
            </Tip>
              </>
            )}
          </div>

          {/* Experience */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-3 shadow-xs">
            <div
              onClick={() => toggleCard('experience')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Experience</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.experience ? '-rotate-90' : ''
                  }`}
                />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCollapsedCards((p) => ({ ...p, experience: false }));
                  setResume((prev) => ({
                    ...prev,
                    experience: [
                      ...prev.experience,
                      {
                        id: `exp-${Date.now()}`,
                        role: '',
                        company: '',
                        location: '',
                        period: '',
                        highlights: [''],
                      },
                    ],
                  }));
                }}
                className="inline-flex items-center gap-1 text-xs font-medium shell-accent-text hover:opacity-80 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Role
              </button>
            </div>

            {!collapsedCards.experience && resume.experience.map((exp, idx) => (
              <motion.div
                layout
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                key={exp.id}
                draggable
                onDragStart={() => setDragExpIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragExpIdx === null || dragExpIdx === idx) return;
                  setResume((p) => {
                    const next = [...p.experience];
                    const [moved] = next.splice(dragExpIdx, 1);
                    next.splice(idx, 0, moved);
                    return { ...p, experience: next };
                  });
                  setDragExpIdx(null);
                }}
                onDragEnd={() => setDragExpIdx(null)}
                className={`shell-subcard border border-slate-200/80 rounded-md p-3 space-y-2.5 bg-slate-50/40 transition-opacity ${
                  dragExpIdx === idx ? 'opacity-50' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <GripVertical
                    className="w-4 h-4 text-slate-400 shrink-0 cursor-grab active:cursor-grabbing"
                    aria-label="Drag to reorder"
                  />
                  <input
                    value={exp.role}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, role: e.target.value };
                      setResume((p) => ({ ...p, experience: next }));
                    }}
                    placeholder="Role"
                    className="flex-1 px-2 py-1 text-sm font-medium border border-slate-200 rounded bg-white"
                  />
                  <Tip text="Tailor bullets to target JD with AI">
                    <button
                      type="button"
                      disabled={tailoringExpId === exp.id}
                      onClick={() => handleTailorBullets(exp.id)}
                      style={{ borderColor: 'var(--shell-border)' }}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border shell-accent-pill hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-3 h-3" />
                      {tailoringExpId === exp.id ? '...' : 'Tailor'}
                    </button>
                  </Tip>
                  <Tip text="Move role up">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          experience: moveArrayItem(p.experience, idx, -1),
                        }))
                      }
                      className="text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                  </Tip>
                  <Tip text="Move role down">
                    <button
                      type="button"
                      disabled={idx === resume.experience.length - 1}
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          experience: moveArrayItem(p.experience, idx, 1),
                        }))
                      }
                      className="text-slate-400 hover:text-slate-700 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                  </Tip>
                  <Tip text="Remove role">
                    <button
                      type="button"
                      onClick={() =>
                        setResume((p) => ({
                          ...p,
                          experience: p.experience.filter((item) => item.id !== exp.id),
                        }))
                      }
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </Tip>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={exp.company}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, company: e.target.value };
                      setResume((p) => ({ ...p, experience: next }));
                    }}
                    placeholder="Company"
                    className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                  />
                  <input
                    value={exp.location}
                    onChange={(e) => {
                      const next = [...resume.experience];
                      next[idx] = { ...exp, location: e.target.value };
                      setResume((p) => ({ ...p, experience: next }));
                    }}
                    placeholder="Location"
                    className="px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                  />
                </div>
                <PeriodPicker
                  value={exp.period}
                  onChange={(nextPeriod) => {
                    const next = [...resume.experience];
                    next[idx] = { ...exp, period: nextPeriod };
                    setResume((p) => ({ ...p, experience: next }));
                  }}
                />
                <textarea
                  value={exp.highlights.join('\n')}
                  onChange={(e) => {
                    const next = [...resume.experience];
                    next[idx] = {
                      ...exp,
                      highlights: e.target.value.split('\n'),
                    };
                    setResume((p) => ({ ...p, experience: next }));
                  }}
                  rows={3}
                  placeholder="One bullet per line (start with an action verb)"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                />
              </motion.div>
            ))}
          </div>

          {/* Education */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-3 shadow-xs">
            <div
              onClick={() => toggleCard('education')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Education</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.education ? '-rotate-90' : ''
                  }`}
                />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCollapsedCards((p) => ({ ...p, education: false }));
                  setResume((prev) => ({
                    ...prev,
                    education: [
                      ...prev.education,
                      {
                        id: `edu-${Date.now()}`,
                        degree: '',
                        institution: '',
                        period: '',
                        details: '',
                      },
                    ],
                  }));
                }}
                className="inline-flex items-center gap-1 text-xs font-medium shell-accent-text hover:opacity-80 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>
            {!collapsedCards.education && resume.education.map((edu, idx) => (
              <div
                key={edu.id}
                className="shell-subcard border border-slate-200/80 rounded-md p-3 space-y-2 bg-slate-50/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={edu.degree}
                    onChange={(e) => {
                      const next = [...resume.education];
                      next[idx] = { ...edu, degree: e.target.value };
                      setResume((p) => ({ ...p, education: next }));
                    }}
                    placeholder="Degree"
                    className="flex-1 px-2 py-1 text-sm font-medium border border-slate-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setResume((p) => ({
                        ...p,
                        education: p.education.filter((item) => item.id !== edu.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  value={edu.institution}
                  onChange={(e) => {
                    const next = [...resume.education];
                    next[idx] = { ...edu, institution: e.target.value };
                    setResume((p) => ({ ...p, education: next }));
                  }}
                  placeholder="Institution"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                />
                <PeriodPicker
                  value={edu.period}
                  onChange={(nextPeriod) => {
                    const next = [...resume.education];
                    next[idx] = { ...edu, period: nextPeriod };
                    setResume((p) => ({ ...p, education: next }));
                  }}
                />
                <input
                  value={edu.details ?? ''}
                  onChange={(e) => {
                    const next = [...resume.education];
                    next[idx] = { ...edu, details: e.target.value };
                    setResume((p) => ({ ...p, education: next }));
                  }}
                  placeholder="Focus / Honors (optional)"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                />
              </div>
            ))}
          </div>

          {/* Projects */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-3 shadow-xs">
            <div
              onClick={() => toggleCard('projects')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Projects</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.projects ? '-rotate-90' : ''
                  }`}
                />
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setCollapsedCards((p) => ({ ...p, projects: false }));
                  setResume((prev) => ({
                    ...prev,
                    projects: [
                      ...prev.projects,
                      {
                        id: `proj-${Date.now()}`,
                        name: '',
                        link: '',
                        description: '',
                      },
                    ],
                  }));
                }}
                className="inline-flex items-center gap-1 text-xs font-medium shell-accent-text hover:opacity-80 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>
            {!collapsedCards.projects && resume.projects.map((proj, idx) => (
              <div
                key={proj.id}
                className="shell-subcard border border-slate-200/80 rounded-md p-3 space-y-2 bg-slate-50/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <input
                    value={proj.name}
                    onChange={(e) => {
                      const next = [...resume.projects];
                      next[idx] = { ...proj, name: e.target.value };
                      setResume((p) => ({ ...p, projects: next }));
                    }}
                    placeholder="Project Name"
                    className="flex-1 px-2 py-1 text-sm font-medium border border-slate-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setResume((p) => ({
                        ...p,
                        projects: p.projects.filter((item) => item.id !== proj.id),
                      }))
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  value={proj.link ?? ''}
                  onChange={(e) => {
                    const next = [...resume.projects];
                    next[idx] = { ...proj, link: e.target.value };
                    setResume((p) => ({ ...p, projects: next }));
                  }}
                  placeholder="Link (optional)"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                />
                <textarea
                  value={proj.description}
                  onChange={(e) => {
                    const next = [...resume.projects];
                    next[idx] = { ...proj, description: e.target.value };
                    setResume((p) => ({ ...p, projects: next }));
                  }}
                  rows={2}
                  placeholder="Description"
                  className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white"
                />
              </div>
            ))}
          </div>

          {/* Skills */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-2 shadow-xs">
            <div
              onClick={() => toggleCard('skills')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Skills (comma-separated)</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.skills ? '-rotate-90' : ''
                  }`}
                />
              </span>
            </div>
            {!collapsedCards.skills && (
              <Tip text="Enter skills separated by commas (e.g. TypeScript, React, SQL)">
                <input
                  value={resume.skills.join(', ')}
                  onChange={(e) =>
                    setResume((p) => ({
                      ...p,
                      skills: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </Tip>
            )}
          </div>
          {/* Certifications / Custom Section */}
          <div className="shell-surface bg-white border border-slate-200/90 rounded-lg p-4 space-y-2.5 shadow-xs">
            <div
              onClick={() => toggleCard('custom')}
              className="flex items-center justify-between cursor-pointer select-none"
            >
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <span>Certifications / Extra</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    collapsedCards.custom ? '-rotate-90' : ''
                  }`}
                />
              </span>
            </div>
            {!collapsedCards.custom && (
              <>
                <input
                  value={resume.customTitle ?? 'Certifications & Awards'}
                  onChange={(e) =>
                    setResume((p) => ({ ...p, customTitle: e.target.value }))
                  }
                  placeholder="Section Title"
                  className="w-full px-2.5 py-1.5 text-sm border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
                <textarea
                  value={(resume.customItems ?? []).join('\n')}
                  onChange={(e) =>
                    setResume((p) => ({
                      ...p,
                      customItems: e.target.value.split('\n'),
                    }))
                  }
                  rows={2}
                  placeholder="One item per line (e.g. AWS Solutions Architect — 2024)"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md focus:outline-none focus:border-blue-500"
                />
              </>
            )}
          </div>
        </section>

        {/* Right: Crisp Paper Resume Preview */}
        <section className="lg:col-span-7 flex justify-center items-start px-6 sm:pr-14 py-5 lg:pl-4 lg:h-full lg:overflow-y-auto">
          <article
            ref={sheetRef}
            className={`print-sheet w-full max-w-[816px] bg-white border border-stone-200/90 shadow-[0_4px_24px_-6px_rgba(15,23,42,0.08)] rounded-sm text-slate-900 ${
              density === 'compact'
                ? 'px-7 py-6 sm:px-9 sm:py-7'
                : 'px-8 py-9 sm:px-11 sm:py-11'
            } ${
              resume.theme === 'serif'
                ? 'font-serif'
                : resume.theme === 'mono'
                ? '[&_h2]:font-mono [&_h2]:tracking-widest'
                : resume.theme === 'minimal'
                ? '[&_p.text-blue-700]:text-slate-700'
                : resume.theme === 'swiss'
                ? '[&_h1]:uppercase [&_h1]:tracking-wider [&_h2]:border-t [&_h2]:border-slate-900 [&_h2]:pt-2 [&_h2]:text-slate-900 [&_p.text-blue-700]:text-slate-700'
                : resume.theme === 'executive'
                ? '[&_header]:text-center [&_header>div]:justify-center [&_h1]:font-editorial [&_h1]:text-3xl [&_h2]:font-editorial [&_h2]:normal-case [&_h2]:text-sm [&_h2]:tracking-normal [&_h2]:text-slate-900'
                : resume.theme === 'teal'
                ? '[&_p.text-blue-700]:text-teal-700 [&_h2]:text-teal-800 [&_a:hover]:text-teal-700'
                : ''
            }`}
          >
            <header className="border-b border-slate-200 pb-4 mb-5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-950">
                {resume.basics.name || 'Your Name'}
              </h1>
              {resume.basics.headline && (
                <p className="text-sm font-medium text-blue-700 mt-0.5">
                  {resume.basics.headline}
                </p>
              )}
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-600 mt-2">
                {resume.basics.email && <span>{resume.basics.email}</span>}
                {resume.basics.phone && <span>• {resume.basics.phone}</span>}
                {resume.basics.location && <span>• {resume.basics.location}</span>}
                {resume.basics.website && (
                  <span>
                    •{' '}
                    <a
                      href={toHref(resume.basics.website)}
                      target="_blank"
                      rel="noreferrer"
                      className="underline decoration-slate-300 underline-offset-2 hover:text-blue-700"
                    >
                      {resume.basics.websiteLabel?.trim()
                        ? resume.basics.websiteLabelOnly
                          ? resume.basics.websiteLabel.trim()
                          : `${resume.basics.websiteLabel.trim()}: ${resume.basics.website}`
                        : resume.basics.website}
                    </a>
                  </span>
                )}
                {(resume.basics.links ?? [])
                  .filter((l) => l.url.trim().length > 0)
                  .map((l) => (
                    <span key={l.id}>
                      •{' '}
                      <a
                        href={toHref(l.url)}
                        target="_blank"
                        rel="noreferrer"
                        className="underline decoration-slate-300 underline-offset-2 hover:text-blue-700"
                      >
                        {l.label.trim()
                          ? l.labelOnly
                            ? l.label.trim()
                            : `${l.label.trim()}: ${l.url}`
                          : l.url}
                      </a>
                    </span>
                  ))}
              </div>
            </header>

            {sectionOrder.map((key) => {
              if (hiddenSections.has(key)) return null;

              if (key === 'summary' && resume.basics.summary) {
                return (
                  <section key={key} className="mb-5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Summary
                    </h2>
                    <p className="text-sm leading-relaxed text-slate-800">
                      {resume.basics.summary}
                    </p>
                  </section>
                );
              }

              if (key === 'experience' && resume.experience.length > 0) {
                return (
                  <section key={key} className="mb-5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Experience
                    </h2>
                    <div className="space-y-4">
                      {resume.experience.map((exp) => (
                        <div key={exp.id}>
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="text-sm font-semibold text-slate-950">
                              {exp.role}{' '}
                              <span className="font-normal text-slate-600">
                                — {exp.company}
                              </span>
                            </h3>
                            <span className="text-xs text-slate-500 shrink-0">
                              {exp.period}
                            </span>
                          </div>
                          {exp.location && (
                            <p className="text-xs text-slate-500 mb-1">{exp.location}</p>
                          )}
                          <ul className="list-disc list-outside ml-4 space-y-1 text-sm text-slate-800">
                            {exp.highlights
                              .filter((h) => h.trim().length > 0)
                              .map((h, i) => (
                                <li key={i} className="leading-snug">
                                  {h}
                                </li>
                              ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              if (key === 'education' && resume.education.length > 0) {
                return (
                  <section key={key} className="mb-5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Education
                    </h2>
                    <div className="space-y-2">
                      {resume.education.map((edu) => (
                        <div key={edu.id} className="flex items-baseline justify-between">
                          <div>
                            <p className="text-sm font-semibold text-slate-950">
                              {edu.degree}
                            </p>
                            <p className="text-xs text-slate-600">
                              {edu.institution}
                              {edu.details ? ` — ${edu.details}` : ''}
                            </p>
                          </div>
                          <span className="text-xs text-slate-500">{edu.period}</span>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              if (key === 'projects' && resume.projects.length > 0) {
                return (
                  <section key={key} className="mb-5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Projects
                    </h2>
                    <div className="space-y-2">
                      {resume.projects.map((proj) => (
                        <div key={proj.id}>
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-sm font-semibold text-slate-950">
                              {proj.name}
                            </p>
                            {proj.link && (
                              <a
                                href={toHref(proj.link)}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-blue-700"
                              >
                                {proj.link}
                              </a>
                            )}
                          </div>
                          <p className="text-sm text-slate-800 leading-snug">
                            {proj.description}
                          </p>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              }

              if (key === 'skills' && resume.skills.length > 0) {
                return (
                  <section key={key} className="mb-5">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      Skills
                    </h2>
                    <p className="text-sm text-slate-800 leading-relaxed">
                      {resume.skills.join(' · ')}
                    </p>
                  </section>
                );
              }

              if (
                key === 'custom' &&
                (resume.customItems ?? []).some((item) => item.trim().length > 0)
              ) {
                return (
                  <section key={key}>
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                      {resume.customTitle || 'Certifications & Awards'}
                    </h2>
                    <ul className="list-disc list-outside ml-4 space-y-1 text-sm text-slate-800">
                      {(resume.customItems ?? [])
                        .filter((item) => item.trim().length > 0)
                        .map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                    </ul>
                  </section>
                );
              }

              return null;
            })}
          </article>
        </section>
      </main>

      {/* Compact 1-line Footer */}
      <footer className="shell-header no-print border-t py-2 px-6 sm:px-14 text-[11px] opacity-90">
        <div className="w-full flex flex-wrap items-center justify-between gap-3 whitespace-nowrap">
          <span>Précis — Local-first resume builder (IndexedDB).</span>
          <div className="flex items-center gap-3">
            <a
              href="https://toolchest.pages.dev/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--shell-accent)] transition-colors underline underline-offset-2"
            >
              ToolChest
              <ExternalLink className="w-3 h-3" />
            </a>
            <span className="opacity-40">·</span>
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowUpiQr((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-[var(--shell-accent)] transition-colors underline underline-offset-2 cursor-pointer"
              >
                <Heart className="w-3 h-3" />
                UPI
              </button>
              {showUpiQr && (
                <>
                  <div
                    className="fixed inset-0 z-20"
                    onClick={() => setShowUpiQr(false)}
                  />
                  <div className="shell-surface absolute bottom-full right-0 mb-2 z-30 w-48 rounded-lg border border-slate-200 bg-white p-2.5 shadow-lg text-center space-y-1.5">
                    <a
                      href="https://toolchest.pages.dev/assets/smoke-qr.png"
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <img
                        src="https://toolchest.pages.dev/assets/smoke-qr.png"
                        alt="UPI QR Code"
                        className="w-full rounded border border-slate-100 bg-white"
                      />
                    </a>
                    <p className="text-[10px] text-slate-500">
                      Click QR for full screen · Any UPI app
                    </p>
                  </div>
                </>
              )}
            </div>
            <a
              href="https://buymeachai.in/roy_a13"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--shell-accent)] transition-colors underline underline-offset-2"
            >
              Chai
            </a>
            <a
              href="https://www.buymeacoffee.com/roy_a13"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[var(--shell-accent)] transition-colors underline underline-offset-2"
            >
              Coffee
            </a>
            <span className="opacity-40">·</span>
            <Tip
              text="Prefer a local self-hosted Docker app?"
              align="right"
            >
              <a
                href="https://github.com/AienTech/dossier"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-[var(--shell-accent)] transition-colors underline underline-offset-2"
              >
                Inspired by AienTech/dossier
                <ExternalLink className="w-3 h-3" />
              </a>
            </Tip>
          </div>
        </div>
      </footer>

      {/* ATS Keyword Match Modal */}
      {showATSModal && (
        <div
          onClick={() => setShowATSModal(false)}
          className="no-print fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="shell-surface bg-white border border-slate-200 rounded-lg max-w-lg w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Target className="w-4 h-4 shell-accent-text" />
                ATS Keyword Match (Local)
              </h3>
              <Tip text="Close" position="bottom">
                <button
                  type="button"
                  onClick={() => setShowATSModal(false)}
                  className="p-1 rounded-md text-slate-500 hover:opacity-80 cursor-pointer"
                  aria-label="Close ATS Match"
                >
                  <X className="w-4 h-4" />
                </button>
              </Tip>
            </div>
            <textarea
              value={jobDesc}
              onChange={(e) => setJobDesc(e.target.value)}
              rows={5}
              placeholder="Paste the target job description here to check keyword coverage (also used by AI Tailor)..."
              className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
            />
            {atsResult && (
              <div className="space-y-3">
                <div className="text-xs font-medium text-slate-700">
                  Match Score:{' '}
                  <span className="text-blue-700 font-bold">{atsResult.score}%</span>
                </div>
                {atsResult.missing.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      Missing Keywords
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {atsResult.missing.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 text-[11px] rounded bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {atsResult.matched.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold text-slate-500 uppercase mb-1">
                      Matched Keywords
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {atsResult.matched.map((kw) => (
                        <span
                          key={kw}
                          className="px-2 py-0.5 text-[11px] rounded bg-emerald-50 text-emerald-800 border border-emerald-200"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* AI Tailoring Modal */}
      {showAIModal && (
        <div
          onClick={() => setShowAIModal(false)}
          className="no-print fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="shell-surface bg-white border border-slate-200 rounded-lg max-w-lg w-full p-5 space-y-4 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Settings2 className="w-4 h-4 shell-accent-text" />
                Tailor Summary with AI (BYOK / Local)
              </h3>
              <Tip text="Close" position="bottom">
                <button
                  type="button"
                  onClick={() => setShowAIModal(false)}
                  className="p-1 rounded-md text-slate-500 hover:opacity-80 cursor-pointer"
                  aria-label="Close Tailor AI"
                >
                  <X className="w-4 h-4" />
                </button>
              </Tip>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Provider
                </label>
                <select
                  value={aiSettings.provider}
                  onChange={(e) => {
                    const nextProvider = e.target.value as AIProvider;
                    const defaultModels: Record<AIProvider, string> = {
                      gemini: 'gemini-2.5-flash',
                      openai: 'gpt-4o-mini',
                      anthropic: 'claude-3-5-sonnet-latest',
                      ollama: 'llama3.2',
                      custom: '',
                    };
                    setAiSettings((s) => ({
                      ...s,
                      provider: nextProvider,
                      model: defaultModels[nextProvider],
                      baseUrl:
                        nextProvider === 'custom' && s.baseUrl === 'http://localhost:11434'
                          ? 'https://openrouter.ai/api/v1'
                          : s.baseUrl,
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                >
                  <option value="gemini">Google Gemini (BYOK)</option>
                  <option value="openai">OpenAI (BYOK)</option>
                  <option value="anthropic">Anthropic (BYOK)</option>
                  <option value="ollama">Ollama / LM Studio (Local)</option>
                  <option value="custom">Custom (OpenAI-Compatible)</option>
                </select>
                {aiSettings.provider !== 'ollama' && aiSettings.provider !== 'custom' && (
                  <a
                    href={
                      aiSettings.provider === 'gemini'
                        ? 'https://aistudio.google.com/apikey'
                        : aiSettings.provider === 'openai'
                        ? 'https://platform.openai.com/api-keys'
                        : 'https://console.anthropic.com/settings/keys'
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-[11px] shell-accent-text hover:opacity-80 underline underline-offset-2"
                  >
                    Get{' '}
                    {aiSettings.provider === 'gemini'
                      ? 'Gemini'
                      : aiSettings.provider === 'openai'
                      ? 'OpenAI'
                      : 'Anthropic'}{' '}
                    API key
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Model
                </label>
                {(() => {
                  const presets: Record<AIProvider, string[]> = {
                    gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-2.0-flash'],
                    openai: ['gpt-4o-mini', 'gpt-4o', 'o3-mini'],
                    anthropic: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-3-7-sonnet-latest'],
                    ollama: ['llama3.2', 'qwen2.5', 'mistral'],
                    custom: customModels,
                  };
                  const list = presets[aiSettings.provider];
                  const isCustom = list.length === 0 || !list.includes(aiSettings.model);
                  return (
                    <div className="space-y-1.5">
                      {list.length > 0 && (
                        <select
                          value={isCustom ? '__custom__' : aiSettings.model}
                          onChange={(e) => {
                            if (e.target.value === '__custom__') {
                              setAiSettings((s) => ({ ...s, model: '' }));
                            } else {
                              setAiSettings((s) => ({ ...s, model: e.target.value }));
                            }
                          }}
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white"
                        >
                          {list.map((m) => (
                            <option key={m} value={m}>
                              {m}
                            </option>
                          ))}
                          <option value="__custom__">Custom...</option>
                        </select>
                      )}
                      {isCustom && (
                        <input
                          value={aiSettings.model}
                          onChange={(e) =>
                            setAiSettings((s) => ({ ...s, model: e.target.value }))
                          }
                          placeholder="Type custom model name"
                          className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                        />
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {(aiSettings.provider === 'ollama' || aiSettings.provider === 'custom') && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-600">
                    {aiSettings.provider === 'custom' ? 'API Base URL (OpenAI-compatible)' : 'Local Base URL'}
                  </label>
                  {aiSettings.provider === 'custom' && (
                    <button
                      type="button"
                      disabled={fetchingModels || !aiSettings.baseUrl}
                      onClick={async () => {
                        setFetchingModels(true);
                        setAiError(null);
                        try {
                          const fetched = await fetchOpenAICompatibleModels(
                            aiSettings.baseUrl,
                            aiSettings.apiKey
                          );
                          setCustomModels(fetched);
                          if (fetched.length > 0 && !aiSettings.model) {
                            setAiSettings((s) => ({ ...s, model: fetched[0] }));
                          }
                        } catch (err) {
                          setAiError(
                            err instanceof Error ? err.message : 'Failed to fetch models.'
                          );
                        } finally {
                          setFetchingModels(false);
                        }
                      }}
                      className="text-[11px] font-medium shell-accent-text hover:opacity-80 cursor-pointer disabled:opacity-50"
                    >
                      {fetchingModels ? 'Fetching...' : 'Fetch Models'}
                    </button>
                  )}
                </div>
                <input
                  value={aiSettings.baseUrl}
                  onChange={(e) =>
                    setAiSettings((s) => ({ ...s, baseUrl: e.target.value }))
                  }
                  placeholder={
                    aiSettings.provider === 'custom'
                      ? 'https://openrouter.ai/api/v1'
                      : 'http://localhost:11434'
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                />
              </div>
            )}
            {aiSettings.provider !== 'ollama' && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  API Key {aiSettings.provider === 'custom' ? '(optional if endpoint is open)' : '(stored locally in IndexedDB)'}
                </label>
                <input
                  type="password"
                  value={aiSettings.apiKey}
                  onChange={(e) =>
                    setAiSettings((s) => ({ ...s, apiKey: e.target.value }))
                  }
                  placeholder="Paste your API key"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Target Job Description
              </label>
              <textarea
                value={jobDesc}
                onChange={(e) => setJobDesc(e.target.value)}
                rows={4}
                placeholder="Paste the job description here..."
                className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md"
              />
            </div>

            {aiError && (
              <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded p-2">
                {aiError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAIModal(false)}
                className="shell-surface px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 text-slate-700 hover:opacity-90 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={aiLoading || !jobDesc.trim()}
                onClick={handleTailorSummary}
                style={{ backgroundColor: 'var(--shell-accent)', color: 'var(--shell-tip-text)' }}
                className="px-3 py-1.5 text-xs font-medium rounded-md hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                {aiLoading ? 'Tailoring...' : 'Tailor Summary'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
