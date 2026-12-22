import type { AISettings, ResumeData } from '../types/resume';

export async function tailorSummaryWithAI(
  resume: ResumeData,
  jobDescription: string,
  settings: AISettings
): Promise<string> {
  const prompt = [
    'You are an expert technical resume editor. Rewrite the candidate summary below to align with the target job description.',
    'Keep it concise (2-3 sentences), factual, and ATS-friendly. Do not invent experience.',
    '',
    `Current Summary:\n${resume.basics.summary}`,
    '',
    `Target Job Description:\n${jobDescription}`,
    '',
    'Return ONLY the rewritten summary text.',
  ].join('\n');

  if (settings.provider === 'gemini') {
    if (!settings.apiKey) throw new Error('Gemini API key is required.');
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        settings.model || 'gemini-2.5-flash'
      )}:generateContent?key=${encodeURIComponent(settings.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini error: ${res.status}`);
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Empty response from Gemini.');
    return text.trim();
  }

  if (settings.provider === 'openai') {
    if (!settings.apiKey) throw new Error('OpenAI API key is required.');
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model: settings.model || 'gpt-4o-mini',
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI error: ${res.status}`);
    const data = await res.json();
    return (data?.choices?.[0]?.message?.content ?? '').trim();
  }

  if (settings.provider === 'anthropic') {
    if (!settings.apiKey) throw new Error('Anthropic API key is required.');
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({
        model: settings.model || 'claude-3-5-sonnet-latest',
        max_tokens: 400,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Anthropic error: ${res.status}`);
    const data = await res.json();
    return (data?.content?.[0]?.text ?? '').trim();
  }

  if (settings.provider === 'custom') {
    if (!settings.baseUrl) throw new Error('Base URL is required for custom provider.');
    if (!settings.model) throw new Error('Model name is required.');
    const base = settings.baseUrl.replace(/\/$/, '');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (settings.apiKey) headers.Authorization = `Bearer ${settings.apiKey}`;
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: settings.model,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Custom provider error: ${res.status}`);
    const data = await res.json();
    return (data?.choices?.[0]?.message?.content ?? '').trim();
  }

  // Ollama / LM Studio local endpoint
  const base = (settings.baseUrl || 'http://localhost:11434').replace(/\/$/, '');
  const res = await fetch(`${base}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: settings.model || 'llama3.2',
      prompt,
      stream: false,
    }),
  });
  if (!res.ok) throw new Error(`Local AI error: ${res.status}`);
  const data = await res.json();
  return (data?.response ?? '').trim();
}

export async function tailorBulletsWithAI(
  role: string,
  company: string,
  highlights: string[],
  jobDescription: string,
  settings: AISettings
): Promise<string[]> {
  const prompt = [
    'You are an expert technical resume editor. Rewrite the bullet points below for the given role to better align with the target job description.',
    'Keep each bullet concise, action-oriented, and truthful. Do not invent metrics or experience.',
    '',
    `Role: ${role} at ${company}`,
    `Current Bullets:\n${highlights.map((h) => `- ${h}`).join('\n')}`,
    '',
    `Target Job Description:\n${jobDescription}`,
    '',
    'Return ONLY the rewritten bullets, one per line, without leading dashes or numbers.',
  ].join('\n');

  const fakeResume = {
    basics: { summary: prompt },
  } as unknown as ResumeData;

  const raw = await tailorSummaryWithAI(fakeResume, jobDescription, settings);
  return raw
    .split('\n')
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);
}

export async function fetchOpenAICompatibleModels(
  baseUrl: string,
  apiKey: string
): Promise<string[]> {
  const base = baseUrl.replace(/\/$/, '');
  const headers: Record<string, string> = {};
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
  const res = await fetch(`${base}/models`, { headers });
  if (!res.ok) throw new Error(`Could not fetch models (${res.status}).`);
  const data = await res.json();
  const list = Array.isArray(data?.data) ? data.data : [];
  return list
    .map((m: { id?: string }) => m.id)
    .filter((id: unknown): id is string => typeof id === 'string' && id.length > 0)
    .slice(0, 50);
}
