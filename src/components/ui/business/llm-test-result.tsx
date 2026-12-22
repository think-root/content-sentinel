import { useEffect, useRef } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import type { LlmTestState } from '@/hooks/useLlmTest';
import { splitByLanguage } from '@/utils/llm-test';

interface LlmTestResultProps {
  test: LlmTestState;
  hasUnsavedChanges: boolean;
}

const FAILED_STEP = {
  provider: 'The request to the provider failed',
  validation: 'The model answered, but a real generation would reject the text',
};

export const LlmTestResult = ({ test, hasUnsavedChanges }: LlmTestResultProps) => {
  const box = useRef<HTMLDivElement>(null);

  // On a phone the result lands below the visible part of the page
  useEffect(() => {
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [test]);

  // The live region must be there before its content for screen readers to announce it
  if (test.state === 'idle' || test.state === 'running') return <div role="status" className="!mt-0" />;

  const result = test.state === 'done' ? test.result : null;
  const passed = result?.status === 'ok';
  const title = passed
    ? 'Test passed'
    : (result?.step && FAILED_STEP[result.step]) || 'The test could not run';
  const error = test.state === 'failed' ? test.message : result?.error;
  const Icon = passed ? CheckCircle2 : AlertCircle;

  return (
    <div role="status">
      <div
        ref={box}
        className={`scroll-mb-24 rounded-lg border p-4 space-y-3 text-sm ${passed ? 'border-success/30 bg-success/10' : 'border-destructive/30 bg-destructive/10'}`}
      >
        <div className="flex items-start gap-2 font-medium">
          <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${passed ? 'text-success' : 'text-destructive'}`} />
          <span className="flex-1">{title}</span>
          {result && (
            <span className="shrink-0 font-normal text-muted-foreground">{(result.duration_ms / 1000).toFixed(1)} s</span>
          )}
        </div>
        {passed && hasUnsavedChanges && <p>These values are not saved yet.</p>}
        {error && <p className="whitespace-pre-wrap break-words">{error}</p>}
        {result?.text && (
          <div className="space-y-2 max-h-64 overflow-y-auto text-muted-foreground">
            {splitByLanguage(result.text).map(({ code, text }, index) => (
              <p key={index} className="whitespace-pre-wrap break-words">
                {code && <span className="mr-2 font-medium uppercase text-foreground">{code}</span>}
                {text}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
