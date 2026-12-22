import * as pdfjsLib from 'pdfjs-dist';
import { type ResumeData, SAMPLE_RESUME } from '../types/resume';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export async function parsePDFResume(file: File, targetId: string): Promise<ResumeData> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  const pages: string[] = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    pages.push(strings.join(' '));
  }

  const fullText = pages.join('\n').replace(/\s+/g, ' ').trim();
  if (!fullText) {
    throw new Error('Could not extract text from this PDF (it may be scanned/image-only).');
  }

  const emailMatch = fullText.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const phoneMatch = fullText.match(/(?:\+?\d[\d\s().-]{7,}\d)/);
  const urlMatch = fullText.match(/(?:https?:\/\/)?(?:www\.)?(?:github\.com|linkedin\.com)\/[^\s,;]+/i);

  const firstWords = fullText.split(/\s+/).slice(0, 4).join(' ');
  const summarySnippet = fullText.slice(0, 450);
  const skillsMatch = fullText.match(/skills[:\s]+([^.]{5,200})/i);
  const extractedSkills = skillsMatch
    ? skillsMatch[1]
        .split(/[,·|•]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 1 && s.length < 32)
    : SAMPLE_RESUME.skills;

  return {
    ...SAMPLE_RESUME,
    id: targetId,
    title: file.name.replace(/\.pdf$/i, '') || 'Imported PDF',
    updatedAt: new Date().toISOString(),
    basics: {
      ...SAMPLE_RESUME.basics,
      name: firstWords || SAMPLE_RESUME.basics.name,
      email: emailMatch?.[0] ?? SAMPLE_RESUME.basics.email,
      phone: phoneMatch?.[0]?.trim() ?? SAMPLE_RESUME.basics.phone,
      website: urlMatch?.[0] ?? SAMPLE_RESUME.basics.website,
      summary: summarySnippet,
    },
    skills: extractedSkills.length > 0 ? extractedSkills : SAMPLE_RESUME.skills,
  };
}
