import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { updatePlannerSettings } from './api';
import type { CompanySettings, PlannerSettingsFormValues } from '../../types/company-settings';
import { useTranslation } from 'react-i18next';

const weight = z.coerce.number().int().min(0).max(10);

const schema = z.object({
  planner_weekend_policy: z.enum(['fair', 'single_staffed']),
  planner_night_weight: weight,
  planner_sunday_weight: weight,
  planner_saturday_weight: weight,
  planner_rotation_break_weight: weight,
  planner_rotation_enabled: z.boolean(),
  planner_max_leads_per_shift: z.coerce.number().int().min(1).max(5),
  planner_horizon_weeks: z.coerce.number().int().min(1).max(12),
});

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

function valuesFrom(settings: CompanySettings): PlannerSettingsFormValues {
  return {
    planner_weekend_policy: settings.planner_weekend_policy,
    planner_night_weight: settings.planner_night_weight,
    planner_sunday_weight: settings.planner_sunday_weight,
    planner_saturday_weight: settings.planner_saturday_weight,
    planner_rotation_break_weight: settings.planner_rotation_break_weight,
    planner_rotation_enabled: settings.planner_rotation_enabled,
    planner_max_leads_per_shift: settings.planner_max_leads_per_shift,
    planner_horizon_weeks: settings.planner_horizon_weeks,
  };
}

const WEIGHTS: { name: keyof PlannerSettingsFormValues; label: string }[] = [
  { name: 'planner_night_weight', label: 'planner_settings.nights' },
  { name: 'planner_sunday_weight', label: 'planner_settings.sundays' },
  { name: 'planner_saturday_weight', label: 'planner_settings.saturdays' },
  { name: 'planner_rotation_break_weight', label: 'planner_settings.rotation_breaks' },
];

export function RosterPlannerSettingsPanel({ settings }: { settings: CompanySettings }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: valuesFrom(settings),
  });

  useEffect(() => {
    reset(valuesFrom(settings));
  }, [settings, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => updatePlannerSettings(values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['company-settings'] }),
  });

  return (
    <Card className="max-w-lg">
      <h2 className="mb-1 text-base font-extrabold text-x-brown">{t('planner_settings.title')}</h2>
      <p className="mb-4 text-xs text-slate-500">
        {t('planner_settings.intro')}
      </p>

      <form onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <p className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">{t('planner_settings.fairness_weights')}</p>
        <p className="mb-2 text-xs text-slate-500">
          {t('planner_settings.fairness_weights_help')}
        </p>
        <div className="mb-4 grid grid-cols-4 gap-3">
          {WEIGHTS.map(({ name, label }) => (
            <label key={name} className="text-xs font-semibold text-slate-600">
              {t(label)}
              <input
                type="number"
                step="1"
                min={0}
                max={10}
                className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
                {...register(name)}
              />
            </label>
          ))}
        </div>

        <div className="mb-4 border-t border-slate-200 pt-4">
          <label className="text-xs font-semibold text-slate-600">
            {t('planner_settings.weekend_policy')}
            <select
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('planner_weekend_policy')}
            >
              <option value="fair">{t('planner_settings.weekend_fair')}</option>
              <option value="single_staffed">{t('planner_settings.weekend_single')}</option>
            </select>
          </label>
          <p className="mt-1 text-xs text-slate-500">
            {t('planner_settings.weekend_help')}
          </p>
        </div>

        <div className="mb-4 border-t border-slate-200 pt-4">
          <label className="flex items-start gap-2 text-xs font-semibold text-slate-600">
            <input type="checkbox" className="mt-0.5" {...register('planner_rotation_enabled')} />
            <span>
              {t('planner_settings.weekly_rotation')}
              <span className="mt-0.5 block font-normal text-slate-500">
                {t('planner_settings.weekly_rotation_help')}
              </span>
            </span>
          </label>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4">
          <label className="text-xs font-semibold text-slate-600">
            {t('planner_settings.max_leads')}
            <input
              type="number"
              step="1"
              min={1}
              max={5}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('planner_max_leads_per_shift')}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {t('planner_settings.horizon')}
            <input
              type="number"
              step="1"
              min={1}
              max={12}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('planner_horizon_weeks')}
            />
          </label>
        </div>
        <p className="mb-4 text-xs text-slate-500">
          {t('planner_settings.horizon_help')}
        </p>

        <Button type="submit" disabled={isSubmitting || mutation.isPending}>
          {t('common.save')}
        </Button>
        {mutation.isError && <p className="mt-2 text-xs text-red-600">{t('planner_settings.save_error')}</p>}
      </form>
    </Card>
  );
}
