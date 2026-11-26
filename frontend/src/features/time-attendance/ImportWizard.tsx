import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import type {
  CommitImportPayload,
  DetailedColumnMapping,
  ImportShape,
  ImportSummary,
  SimpleColumnMapping,
} from '../../types/time-attendance';
import { commitImport, previewImport } from './api';
import { useTranslation } from 'react-i18next';

interface ImportWizardProps {
  onImported: (summary: ImportSummary) => void;
}

const SIMPLE_FIELDS: { key: keyof SimpleColumnMapping; label: string }[] = [
  { key: 'employee_identifier', label: 'time_attendance.field.employee_email' },
  { key: 'work_date', label: 'time_attendance.field.work_date' },
  { key: 'clock_in', label: 'time_attendance.field.clock_in' },
  { key: 'clock_out', label: 'time_attendance.field.clock_out' },
  { key: 'break_minutes', label: 'time_attendance.field.break_minutes' },
];

const DETAILED_FIELDS: { key: keyof DetailedColumnMapping; label: string }[] = [
  { key: 'employee_identifier', label: 'time_attendance.field.employee_email' },
  { key: 'work_date', label: 'time_attendance.field.work_date' },
  { key: 'event_time', label: 'time_attendance.field.event_time' },
  { key: 'event_type', label: 'time_attendance.field.event_type' },
];

export function ImportWizard({ onImported }: ImportWizardProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [shape, setShape] = useState<ImportShape | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [importToken, setImportToken] = useState<string | null>(null);
  const [headers, setHeaders] = useState<string[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});

  const previewMutation = useMutation({
    mutationFn: () => previewImport(shape as ImportShape, file as File),
    onSuccess: (preview) => {
      setImportToken(preview.import_token);
      setHeaders(preview.headers);
    },
  });

  const commitMutation = useMutation({
    mutationFn: () =>
      commitImport({
        import_token: importToken as string,
        shape: shape as ImportShape,
        column_mapping: mapping as unknown as SimpleColumnMapping | DetailedColumnMapping,
      } satisfies CommitImportPayload),
    onSuccess: (summary) => {
      onImported(summary);
      void queryClient.invalidateQueries({ queryKey: ['time-clock-entries'] });
      setShape(null);
      setFile(null);
      setImportToken(null);
      setHeaders([]);
      setMapping({});
    },
  });

  function selectShape(next: ImportShape) {
    setShape(next);
    setFile(null);
    setImportToken(null);
    setHeaders([]);
    setMapping({});
  }

  const fields = shape === 'detailed' ? DETAILED_FIELDS : SIMPLE_FIELDS;
  const mappingComplete = fields
    .filter((f) => shape === 'simple' || f.key !== 'break_minutes')
    .every((f) => mapping[f.key]);

  return (
    <Card>
      <h2 className="mb-4 text-base font-extrabold text-x-brown">{t('time_attendance.import_title')}</h2>

      <div className="mb-4">
        <label className="mb-1 block text-xs font-semibold text-slate-600">{t('time_attendance.step_shape')}</label>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={shape === 'simple' ? 'primary' : 'secondary'}
            onClick={() => selectShape('simple')}
          >
            {t('time_attendance.shape_simple')}
          </Button>
          <Button
            type="button"
            variant={shape === 'detailed' ? 'primary' : 'secondary'}
            onClick={() => selectShape('detailed')}
          >
            {t('time_attendance.shape_detailed')}
          </Button>
        </div>
      </div>

      {shape && (
        <div className="mb-4">
          <label className="mb-1 block text-xs font-semibold text-slate-600">{t('time_attendance.step_upload')}</label>
          <input
            type="file"
            accept=".csv,.txt,.xlsx,.xls"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-x-warmbg file:px-3 file:py-2 file:text-xs file:font-semibold file:text-x-brown"
          />
          <div className="mt-2">
            <Button
              type="button"
              disabled={!file || previewMutation.isPending}
              onClick={() => previewMutation.mutate()}
            >
              {previewMutation.isPending ? t('time_attendance.reading_file') : t('time_attendance.continue')}
            </Button>
          </div>
          {previewMutation.isError && (
            <p className="mt-2 text-sm text-rose-600">{t('time_attendance.read_error')}</p>
          )}
        </div>
      )}

      {headers.length > 0 && (
        <div className="mb-4">
          <label className="mb-2 block text-xs font-semibold text-slate-600">{t('time_attendance.step_map')}</label>
          <div className="space-y-2">
            {fields.map((field) => (
              <div key={field.key} className="flex items-center gap-3">
                <span className="w-36 text-xs text-slate-500">{t(field.label)}</span>
                <select
                  className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-sm"
                  value={mapping[field.key] ?? ''}
                  onChange={(e) => setMapping((m) => ({ ...m, [field.key]: e.target.value }))}
                >
                  <option value="">{t('time_attendance.select_column')}</option>
                  {headers.map((header) => (
                    <option key={header} value={header}>
                      {header}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <div className="mt-3">
            <Button
              type="button"
              disabled={!mappingComplete || commitMutation.isPending}
              onClick={() => commitMutation.mutate()}
            >
              {commitMutation.isPending ? t('time_attendance.importing') : t('time_attendance.import')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
