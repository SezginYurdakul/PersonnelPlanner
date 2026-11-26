import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { updateFairnessWeights } from './api';
import type { CompanySettings } from '../../types/company-settings';
import { useTranslation } from 'react-i18next';

const schema = z.object({
  fairness_night_weight: z.coerce.number().min(0).max(99.99),
  fairness_afternoon_weight: z.coerce.number().min(0).max(99.99),
  fairness_day_weight: z.coerce.number().min(0).max(99.99),
  fairness_sunday_weight: z.coerce.number().min(0).max(99.99),
  fairness_saturday_weight: z.coerce.number().min(0).max(99.99),
  fairness_weekday_weight: z.coerce.number().min(0).max(99.99),
  role_rotation_enabled: z.boolean(),
});

type FormInput = z.input<typeof schema>;
type FormValues = z.output<typeof schema>;

export function FairnessWeightsPanel({ settings }: { settings: CompanySettings }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<FormInput, unknown, FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      fairness_night_weight: settings.fairness_night_weight,
      fairness_afternoon_weight: settings.fairness_afternoon_weight,
      fairness_day_weight: settings.fairness_day_weight,
      fairness_sunday_weight: settings.fairness_sunday_weight,
      fairness_saturday_weight: settings.fairness_saturday_weight,
      fairness_weekday_weight: settings.fairness_weekday_weight,
      role_rotation_enabled: settings.role_rotation_enabled,
    },
  });

  useEffect(() => {
    reset({
      fairness_night_weight: settings.fairness_night_weight,
      fairness_afternoon_weight: settings.fairness_afternoon_weight,
      fairness_day_weight: settings.fairness_day_weight,
      fairness_sunday_weight: settings.fairness_sunday_weight,
      fairness_saturday_weight: settings.fairness_saturday_weight,
      fairness_weekday_weight: settings.fairness_weekday_weight,
      role_rotation_enabled: settings.role_rotation_enabled,
    });
  }, [settings, reset]);

  const mutation = useMutation({
    mutationFn: (values: FormValues) => updateFairnessWeights(values),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['company-settings'] }),
  });

  return (
    <Card className="max-w-lg">
      <h2 className="mb-1 text-base font-extrabold text-x-brown">{t('fairness_settings.title')}</h2>
      <p className="mb-4 text-xs text-slate-500">
        {t('fairness_settings.intro')}
      </p>

      <form onSubmit={handleSubmit((values) => mutation.mutate(values))}>
        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{t('fairness_settings.shift_type')}</p>
        <div className="mb-4 grid grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600">
            {t('scheduling.slot_short.day')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_day_weight')}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {t('scheduling.slot_short.afternoon')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_afternoon_weight')}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {t('scheduling.slot_short.night')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_night_weight')}
            />
          </label>
        </div>

        <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">{t('fairness_settings.day_type')}</p>
        <div className="mb-4 grid grid-cols-3 gap-3">
          <label className="text-xs font-semibold text-slate-600">
            {t('fairness_settings.weekday')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_weekday_weight')}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {t('fairness_settings.saturday')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_saturday_weight')}
            />
          </label>
          <label className="text-xs font-semibold text-slate-600">
            {t('company_settings.sunday')}
            <input
              type="number"
              step="0.01"
              min={0}
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-sm"
              {...register('fairness_sunday_weight')}
            />
          </label>
        </div>

        <div className="mb-4 border-t border-slate-200 pt-4">
          <label className="flex items-start gap-2 text-xs font-semibold text-slate-600">
            <input type="checkbox" className="mt-0.5" {...register('role_rotation_enabled')} />
            <span>
              {t('fairness_settings.role_rotation')}
              <span className="mt-0.5 block font-normal text-slate-500">
                {t('fairness_settings.role_rotation_help')}
              </span>
            </span>
          </label>
        </div>

        <Button type="submit" disabled={isSubmitting}>
          {t('common.save')}
        </Button>
      </form>
    </Card>
  );
}
