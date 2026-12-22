export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  period: string;
  highlights: string[];
}

export interface EducationItem {
  id: string;
  degree: string;
  institution: string;
  period: string;
  details?: string;
}

export interface ProjectItem {
  id: string;
  name: string;
  link?: string;
  description: string;
}

export interface LinkItem {
  id: string;
  label: string;
  url: string;
  labelOnly?: boolean;
}

export type SectionKey = 'summary' | 'experience' | 'education' | 'projects' | 'skills' | 'custom';
export type ResumeTheme = 'editorial' | 'serif' | 'mono' | 'minimal' | 'swiss' | 'executive' | 'teal';

export const DEFAULT_SECTION_ORDER: SectionKey[] = [
  'summary',
  'experience',
  'education',
  'projects',
  'skills',
  'custom',
];

export interface ResumeData {
  id: string;
  title: string;
  updatedAt: string;
  theme?: ResumeTheme;
  sectionOrder?: SectionKey[];
  hiddenSections?: SectionKey[];
  customTitle?: string;
  customItems?: string[];
  basics: {
    name: string;
    headline: string;
    email: string;
    phone: string;
    location: string;
    website: string;
    websiteLabel?: string;
    websiteLabelOnly?: boolean;
    links?: LinkItem[];
    summary: string;
  };
  experience: ExperienceItem[];
  education: EducationItem[];
  projects: ProjectItem[];
  skills: string[];
}

export type AIProvider = 'gemini' | 'openai' | 'anthropic' | 'ollama' | 'custom';

export interface AISettings {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'gemini',
  apiKey: '',
  model: 'gemini-2.5-flash',
  baseUrl: 'http://localhost:11434',
};

export const SAMPLE_RESUME: ResumeData = {
  id: 'default-resume',
  title: 'Staff Software Engineer',
  updatedAt: new Date().toISOString(),
  basics: {
    name: 'Jane Doe',
    headline: 'Staff Software Engineer — Lorem Ipsum',
    email: 'jane.doe@example.com',
    phone: '+1 (555) 010-0199',
    location: 'Anywhere, USA',
    website: 'example.com/janedoe',
    summary:
      'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
  },
  experience: [
    {
      id: 'exp-1',
      role: 'Staff Software Engineer',
      company: 'Acme Corp',
      location: 'Remote',
      period: 'Jan 2023 – Present',
      highlights: [
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
        'Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
        'Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur.',
      ],
    },
    {
      id: 'exp-2',
      role: 'Senior Software Engineer',
      company: 'Globex Inc',
      location: 'Remote',
      period: 'Mar 2020 – Dec 2022',
      highlights: [
        'Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.',
        'Sed ut perspiciatis unde omnis iste natus error sit voluptatem accusantium doloremque laudantium.',
      ],
    },
  ],
  education: [
    {
      id: 'edu-1',
      degree: 'B.S. in Computer Science',
      institution: 'State University',
      period: '2014 – 2018',
      details: 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.',
    },
  ],
  projects: [
    {
      id: 'proj-1',
      name: 'Précis',
      link: 'example.com/precis',
      description:
        'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore.',
    },
  ],
  skills: [
    'TypeScript',
    'React',
    'Node.js',
    'Tailwind CSS',
    'IndexedDB',
    'Cloudflare Workers',
    'PostgreSQL',
    'Distributed Systems',
  ],
};
