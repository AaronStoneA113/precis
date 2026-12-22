import type { ResumeData } from '../types/resume';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'will', 'your',
  'about', 'into', 'more', 'other', 'such', 'than', 'then', 'them', 'these',
  'they', 'what', 'when', 'where', 'which', 'while', 'who', 'work', 'years',
  'experience', 'team', 'role', 'skills', 'using', 'including', 'ability',
  'strong', 'build', 'building', 'design', 'develop', 'developing', 'support',
]);

export interface ATSResult {
  matched: string[];
  missing: string[];
  score: number;
}

export function analyzeATSKeywords(resume: ResumeData, jobDescription: string): ATSResult {
  const jdTokens = jobDescription
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  const uniqueJD = Array.from(new Set(jdTokens)).slice(0, 35);
  if (uniqueJD.length === 0) {
    return { matched: [], missing: [], score: 0 };
  }

  const resumeText = [
    resume.basics.headline,
    resume.basics.summary,
    ...resume.skills,
    ...resume.experience.flatMap((e) => [e.role, e.company, ...e.highlights]),
    ...resume.projects.flatMap((p) => [p.name, p.description]),
    ...resume.education.flatMap((ed) => [ed.degree, ed.institution, ed.details ?? '']),
  ]
    .join(' ')
    .toLowerCase();

  const matched: string[] = [];
  const missing: string[] = [];

  for (const kw of uniqueJD) {
    if (resumeText.includes(kw)) {
      matched.push(kw);
    } else {
      missing.push(kw);
    }
  }

  const score = Math.round((matched.length / uniqueJD.length) * 100);
  return { matched, missing, score };
}
