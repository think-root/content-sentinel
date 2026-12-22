/** Answer of content-alchemist's test-llm endpoint. */
export interface LlmTestResult {
  status: 'ok' | 'error';
  /** What failed: the provider call or the check of its answer. */
  step?: 'provider' | 'validation';
  error?: string;
  text?: string;
  duration_ms: number;
}

/** Why the test itself could not run; shown after "Content Alchemist: ". */
export const llmTestHttpError = (status: number, body: string): string => {
  switch (status) {
    case 401:
      return 'the token was rejected. Check ALCHEMIST_TOKEN of the dashboard.';
    case 404:
      return 'this version cannot test settings. Update it and try again.';
    case 429:
      return 'Rate limit exceeded. Try again in a minute.';
    case 504:
    case 524:
      return 'The test took too long. Try a faster model or a lower reasoning effort.';
  }

  let message: unknown = body.trim();
  try {
    message = JSON.parse(body)?.message;
  } catch {
    // Plain text, or an HTML error page, which says nothing useful.
    if (body.trim().startsWith('<')) message = '';
  }
  return (typeof message === 'string' && message) || `The test request failed with status ${status}`;
};

export const parseLlmTestResult = (body: string): LlmTestResult => {
  let result: Partial<LlmTestResult> | null = null;
  try {
    result = JSON.parse(body);
  } catch {
    // Reported below
  }
  if ((result?.status !== 'ok' && result?.status !== 'error') || typeof result.duration_ms !== 'number') {
    throw new Error('Unexpected answer to the test request');
  }
  return result as LlmTestResult;
};

/** Split `===(en)Text===(uk)Текст===` by language; other text comes back whole, without a code. */
export const splitByLanguage = (text: string): { code: string; text: string }[] => {
  const parts = [...text.matchAll(/===\((\w+)\)([\s\S]*?)(?====(?:\(\w+\)|\s*$)|$)/g)]
    .map(([, code, part]) => ({ code, text: part.trim() }));
  return parts.length > 0 ? parts : [{ code: '', text }];
};
