import { useUserScopedMutation } from '../userScopedMutation';
import type { DataExportRequest } from '@guallet/api-client';
import { useGualletClient } from '../GualletClientProvider';

export function useDataExportMutation() {
  const client = useGualletClient();

  return useUserScopedMutation({
    mutationFn: (request: DataExportRequest) =>
      client.dataExporter.exportData(request),
  });
}
