import { useCallback, useEffect, useRef, useState } from 'react';
import { testLlmSettings } from '@/api/alchemist';
import { alchemistErrorMessage } from '@/utils/api-error';
import type { LlmTestResult } from '@/utils/llm-test';
import { normalizePromptForm, type PromptForm } from '@/utils/prompt-settings';

export type LlmTestState =
  | { state: 'idle' }
  | { state: 'running' }
  | { state: 'done'; result: LlmTestResult }
  | { state: 'failed'; message: string };

/**
 * Tests the settings in the form. Changing any of them drops the result and
 * stops a running test, so a result always belongs to the values on screen.
 */
export function useLlmTest(form: PromptForm) {
  const [test, setTest] = useState<LlmTestState>({ state: 'idle' });
  const running = useRef<AbortController | null>(null);
  const formKey = JSON.stringify(normalizePromptForm(form));

  useEffect(() => {
    setTest({ state: 'idle' });
    return () => {
      running.current?.abort();
      running.current = null;
    };
  }, [formKey]);

  const runTest = useCallback(async () => {
    if (running.current) return;
    const controller = new AbortController();
    running.current = controller;
    setTest({ state: 'running' });

    let outcome: LlmTestState;
    try {
      outcome = { state: 'done', result: await testLlmSettings(form, controller.signal) };
    } catch (error) {
      outcome = { state: 'failed', message: alchemistErrorMessage(error) };
    }

    if (controller.signal.aborted) return;
    running.current = null;
    setTest(outcome);
  }, [form]);

  return { test, runTest };
}
