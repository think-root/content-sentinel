import { useState, useEffect, useCallback } from 'react';
import { /*Bot,*/ Save, RotateCcw, AlertCircle, FlaskConical, Loader2, RefreshCw } from 'lucide-react';
import { usePromptSettings } from '@/hooks/usePromptSettings';
import { toast } from '../common/toast-config';
import { ConfirmDialog } from '../common/confirm-dialog';
import { useLanguageValidation } from '@/hooks/useLanguageValidation';
import { useLlmTest } from '@/hooks/useLlmTest';
import { DEFAULT_REASONING_EFFORT, REASONING_EFFORTS, hasPromptChanges, normalizePromptForm, toPromptForm, type PromptForm } from '@/utils/prompt-settings';
import { LlmTestResult } from './llm-test-result';
import { LanguageValidationIndicator } from '../common/language-validation-indicator';
import { Card, CardContent } from '../layout/card';
import { Button } from '../base/button';
import { Input } from '../base/input';
import { Textarea } from '../base/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../base/select';
import { Switch } from '../base/switch';
import { Label } from '../base/label';
import { TooltipProvider } from '../base/tooltip';

const LLM_PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'mistral_api', label: 'Mistral API' },
  { value: 'openrouter', label: 'OpenRouter' },
  { value: 'chutes', label: 'Chutes' }
];

interface PromptSettingsProps {
  onUnsavedChangesChange?: (hasChanges: boolean) => void;
}

export const PromptSettings = ({ onUnsavedChangesChange }: PromptSettingsProps) => {
  const { settings, loading, saving, fetchSettings, updateSettings, resetToDefaults } = usePromptSettings();

  // Initialize local state from cached settings (when available) to avoid UI flicker on mount/tab switch
  const initialLocal: PromptForm = settings ? toPromptForm(settings) : {
    use_direct_url: true,
    llm_provider: 'openai',
    model: 'gpt-4.1',
    temperature: 0.5,
    content: '',
    llm_output_language: '',
    reasoning_effort: ''
  };

  const [localSettings, setLocalSettings] = useState(initialLocal);
  const { test, runTest } = useLlmTest(localSettings);

  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [temperatureError, setTemperatureError] = useState<string | null>(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const {
    languageValidation,
    isValidatingLanguage,
    validateLanguageCodes,
    resetLanguageValidation,
  } = useLanguageValidation('promptLanguageValidationCache');

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Notify parent component about unsaved changes
  useEffect(() => {
    onUnsavedChangesChange?.(hasUnsavedChanges);
  }, [hasUnsavedChanges, onUnsavedChangesChange]);

  useEffect(() => {
    if (settings) {
      setLocalSettings(toPromptForm(settings));
      setHasUnsavedChanges(false);
      // Re-validate languages: a cached result shows immediately, then refreshes in the background
      validateLanguageCodes(settings.llm_output_language || '');
    }
  }, [settings, validateLanguageCodes]);

  const validateTemperature = (value: number): boolean => {
    if (value < 0 || value > 2) {
      setTemperatureError('Temperature must be between 0.0 and 2.0');
      return false;
    }
    setTemperatureError(null);
    return true;
  };

  // Debounced validation
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      validateLanguageCodes(localSettings.llm_output_language);
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [localSettings.llm_output_language, validateLanguageCodes]);

  const handleFieldChange = useCallback((field: string, value: string | number | boolean) => {
    setLocalSettings(prev => {
      const newSettings = { ...prev, [field]: value };

      // Check if there are unsaved changes
      if (settings) {
        setHasUnsavedChanges(hasPromptChanges(newSettings, settings));
      }

      return newSettings;
    });

    if (field === 'temperature' && typeof value === 'number') {
      validateTemperature(value);
    }
  }, [settings]);

  const handleSave = async () => {
    if (!validateTemperature(localSettings.temperature)) {
      return;
    }

    // Validate language codes before saving
    if (!languageValidation.isValid && localSettings.llm_output_language.trim()) {
      toast.error(languageValidation.message || 'Please fix language code errors before saving');
      return;
    }

    if (!hasUnsavedChanges) {
      toast.info('No changes to save', {
        duration: 2000,
      });
      return;
    }

    try {
      await updateSettings(normalizePromptForm(localSettings));
      setHasUnsavedChanges(false);
      toast.success('Prompt settings updated successfully');
    } catch (error) {
      console.error('Failed to save prompt settings:', error);
    }
  };

  const handleReset = () => {
    if (!hasUnsavedChanges) {
      toast.info('No changes to reset', {
        duration: 2000,
      });
      return;
    }

    if (settings) {
      setLocalSettings(toPromptForm(settings));
      setHasUnsavedChanges(false);
      setTemperatureError(null);
      resetLanguageValidation();
      toast.success('Changes reset successfully');
    }
  };

  const handleResetToDefaults = () => {
    setShowResetDialog(true);
  };

  const confirmResetToDefaults = async () => {
    setShowResetDialog(false);
    try {
      await resetToDefaults();
      setHasUnsavedChanges(false);
      setTemperatureError(null);
      resetLanguageValidation();
      toast.success('Settings reset to defaults successfully');
    } catch (error) {
      console.error('Failed to reset to defaults:', error);
      toast.error('Failed to reset settings to defaults');
    }
  };

  const cancelResetToDefaults = () => {
    setShowResetDialog(false);
  };

  const hasInvalidField = !!temperatureError || (!languageValidation.isValid && !!localSettings.llm_output_language.trim());

  return (
    <TooltipProvider>
      <Card className="mb-8">
      <CardContent className="pt-6">
        {loading && !settings ? (
          <div className="space-y-6 animate-pulse">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
                <div className="h-10 bg-muted rounded"></div>
              </div>
              <div>
                <div className="h-4 bg-muted rounded w-1/3 mb-2"></div>
                <div className="h-10 bg-muted rounded"></div>
              </div>
            </div>
            <div>
              <div className="h-4 bg-muted rounded w-1/4 mb-2"></div>
              <div className="h-32 bg-muted rounded"></div>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* LLM Provider */}
              <div className="space-y-2">
                <Label htmlFor="llm_provider" className="flex items-center">
                  Provider
                </Label>
                <Select
                  value={localSettings.llm_provider}
                  onValueChange={(value) => handleFieldChange('llm_provider', value)}
                  disabled={saving}
                >
                  <SelectTrigger id="llm_provider">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    {LLM_PROVIDERS.map((provider) => (
                      <SelectItem key={provider.value} value={provider.value}>
                        {provider.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* AI Model */}
              <div className="space-y-2">
                <Label htmlFor="model" className="flex items-center">
                  Model
                </Label>
                <Input
                  id="model"
                  type="text"
                  value={localSettings.model}
                  onChange={(e) => handleFieldChange('model', e.target.value)}
                  disabled={saving}
                  placeholder="e.g., openai/gpt-4.1-mini:online"
                />
              </div>

              {/* LLM Output Language */}
              <div className="space-y-2">
                <Label htmlFor="llm_output_language" className="flex items-center">
                  Output Languages
                </Label>
                      <div className="relative">
                        <Input
                          id="llm_output_language"
                          type="text"
                          value={localSettings.llm_output_language}
                          onChange={(e) => handleFieldChange('llm_output_language', e.target.value.toLowerCase())}
                          disabled={saving}
                          placeholder="en,uk,fr,de"
                          className={localSettings.llm_output_language.trim() ? 'pr-10' : ''}
                        />
                        {localSettings.llm_output_language.trim() && (
                          <LanguageValidationIndicator validation={languageValidation} isValidating={isValidatingLanguage} />
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground">Comma-separated language codes</div>
              </div>
            </div>


            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Reasoning Effort */}
              <div className="space-y-2">
                <Label htmlFor="reasoning_effort" className="flex items-center">
                  Reasoning Effort
                </Label>
                <Select
                  value={localSettings.reasoning_effort || DEFAULT_REASONING_EFFORT}
                  onValueChange={(value) => handleFieldChange('reasoning_effort', value === DEFAULT_REASONING_EFFORT ? '' : value)}
                  disabled={saving}
                >
                  <SelectTrigger id="reasoning_effort">
                    <SelectValue placeholder="Select effort" />
                  </SelectTrigger>
                  <SelectContent>
                    {REASONING_EFFORTS.map((effort) => (
                      <SelectItem key={effort.value} value={effort.value}>
                        {effort.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <div className="text-xs text-muted-foreground">Default leaves it to the provider. Supported levels depend on the model</div>
              </div>

              {/* Temperature */}
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="temperature" className="flex items-center">
                  Temperature ({localSettings.temperature})
                </Label>
                <div className="space-y-2">
                  <input
                    type="range"
                    id="temperature"
                    min="0"
                    max="2"
                    step="0.1"
                    value={localSettings.temperature}
                    onChange={(e) => handleFieldChange('temperature', parseFloat(e.target.value))}
                    disabled={saving}
                    className="w-full h-2 bg-muted rounded-lg appearance-none cursor-pointer slider"
                  />
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>0.0 (Focused)</span>
                    <span>1.0 (Balanced)</span>
                    <span>2.0 (Creative)</span>
                  </div>
                  {temperatureError && (
                    <div className="flex items-center text-xs text-destructive">
                      <AlertCircle className="h-3 w-3 mr-1" />
                      {temperatureError}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Use Direct URL */}
            <div className="flex items-center space-x-2">
              <Switch
                id="use_direct_url"
                checked={localSettings.use_direct_url}
                onCheckedChange={(checked) => handleFieldChange('use_direct_url', checked)}
                disabled={saving}
                title="When enabled, passes the repository URL directly to the LLM instead of the README content. This allows LLMs with internet access to fetch and analyze the repository directly."
              />
              <Label
                htmlFor="use_direct_url"
                className="cursor-pointer"
                title="When enabled, passes the repository URL directly to the LLM instead of the README content. This allows LLMs with internet access to fetch and analyze the repository directly."
              >
                Use direct URL for LLM API calls
              </Label>
            </div>

            {/* Prompt */}
            <div className="space-y-2">
              <Label htmlFor="content">Prompt</Label>
              <Textarea
                id="content"
                value={localSettings.content}
                onChange={(e) => handleFieldChange('content', e.target.value)}
                disabled={saving}
                placeholder="Enter your AI prompt content here..."
                className="min-h-[170px] resize-vertical"
              />
              <div className="text-xs text-muted-foreground">
                {localSettings.content.length} characters
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row space-y-3 sm:space-y-0 sm:space-x-3 pt-4 border-t border-border">
              <Button
                onClick={handleSave}
                disabled={saving || hasInvalidField}
                variant="default"
                    className="w-full sm:w-auto min-w-[120px]"
                    size="sm"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                {saving ? 'Saving...' : 'Save'}
              </Button>

              <Button
                onClick={runTest}
                disabled={saving || test.state === 'running' || hasInvalidField || !localSettings.model.trim()}
                variant="outline"
                className="w-full sm:w-auto min-w-[120px]"
                size="sm"
                title="Sends one request to the provider with the values above, saved or not. Nothing is published."
              >
                {test.state === 'running' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <FlaskConical className="h-4 w-4 mr-2" />
                )}
                {test.state === 'running' ? 'Testing...' : 'Test'}
              </Button>

              <Button
                onClick={handleReset}
                disabled={saving}
                variant="outline"
                className="w-full sm:w-auto min-w-[120px]"
                size="sm"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Reset
              </Button>

              <Button
                onClick={handleResetToDefaults}
                disabled={saving}
                variant="destructive"
                className="w-full sm:w-auto"
                size="sm"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Reset to Defaults
              </Button>
            </div>

            <LlmTestResult test={test} hasUnsavedChanges={hasUnsavedChanges} />
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        isOpen={showResetDialog}
        title="Reset to Defaults"
        message="Are you sure you want to reset all prompt settings to defaults? This action cannot be undone."
        confirmText="Reset"
        cancelText="Cancel"
        onConfirm={confirmResetToDefaults}
        onCancel={cancelResetToDefaults}
        variant="warning"
      />
      </Card>
    </TooltipProvider>
  );
};