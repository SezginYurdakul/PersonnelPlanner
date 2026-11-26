import { apiClient } from '../api/client';

/**
 * Downloads a file the API sends back (a PDF or Excel export), under the name the server
 * gives it in Content-Disposition, or the fallback.
 */
export async function downloadFile(path: string, params: object, fallbackFilename: string): Promise<void> {
  const response = await apiClient.get(path, {
    params,
    responseType: 'blob',
  });

  const contentDisposition = response.headers['content-disposition'] as string | undefined;
  const filenameMatch = contentDisposition?.match(/filename="?([^"]+)"?/);
  const filename = filenameMatch?.[1] ?? fallbackFilename;

  const url = window.URL.createObjectURL(response.data as Blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
