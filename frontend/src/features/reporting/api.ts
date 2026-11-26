import { apiClient } from '../../api/client';
import { downloadFile } from '../../lib/download';
import type { Report, ReportFilters } from '../../types/reporting';

interface ApiEnvelope<T> {
  data: T;
}

export async function fetchReport(filters: ReportFilters): Promise<Report> {
  const { data } = await apiClient.get<ApiEnvelope<Report>>('/reports', { params: filters });
  return data.data;
}

export async function downloadReportPdf(filters: ReportFilters): Promise<void> {
  await downloadFile('/reports/export/pdf', filters, 'workforce-report.pdf');
}

export async function downloadReportExcel(filters: ReportFilters): Promise<void> {
  await downloadFile('/reports/export/excel', filters, 'workforce-report.xlsx');
}
