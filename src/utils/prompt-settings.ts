import type { PromptSettings } from '@/api/maestro';

/** Select value for "provider default": Radix does not allow an empty item value. */
export const DEFAULT_REASONING_EFFORT = 'default';

export const REASONING_EFFORTS = [
  { value: DEFAULT_REASONING_EFFORT, label: 'Default (provider)' },
  { value: 'minimal', label: 'Minimal' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
  { value: 'xhigh', label: 'Extra high' },
];

/** Editable fields, with the optional ones filled in: older cached settings may lack them. */
export const toPromptForm = (settings: PromptSettings) => ({
  use_direct_url: settings.use_direct_url,
  llm_provider: settings.llm_provider,
  model: settings.model,
  temperature: settings.temperature,
  content: settings.content,
  llm_output_language: settings.llm_output_language || '',
  reasoning_effort: settings.reasoning_effort || '',
});

export type PromptForm = ReturnType<typeof toPromptForm>;

export const hasPromptChanges = (form: PromptForm, saved: PromptSettings): boolean => {
  const savedForm = toPromptForm(saved);
  return (Object.keys(savedForm) as (keyof PromptForm)[]).some(key => form[key] !== savedForm[key]);
};

/** The form as it is saved: without languages the output is English. */
export const normalizePromptForm = (form: PromptForm): PromptForm => ({
  ...form,
  llm_output_language: (form.llm_output_language.trim() || 'en').toLowerCase(),
});

/** `llm_config` for content-alchemist; an empty effort is left out so the provider default applies. */
export const buildLlmConfig = (settings: PromptSettings) => ({
  model: settings.model,
  temperature: settings.temperature,
  ...(settings.reasoning_effort ? { reasoning_effort: settings.reasoning_effort } : {}),
  messages: [
    {
      role: 'system',
      content: settings.content,
    },
  ],
});

/** The LLM part of every content-alchemist request that calls the provider. */
export const buildLlmRequest = (settings: PromptSettings) => ({
  use_direct_url: settings.use_direct_url,
  llm_provider: settings.llm_provider,
  llm_output_language: settings.llm_output_language,
  llm_config: buildLlmConfig(settings),
});
