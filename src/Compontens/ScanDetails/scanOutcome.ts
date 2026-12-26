// Labels for the scan outcome fields the app sends from 1.2.21 onwards.
// Older scans have no module_status / failure_reason, so every helper accepts null.

export interface ModuleStatusItem {
  module: string;
  status: 'communicated' | 'no_communication' | 'not_scanned' | string;
  faults?: number | null;
}

export const SCAN_ENDED_OPTIONS = [
  { value: 'Automatic_success', label: 'Success' },
  { value: 'Automatic_failure', label: 'Failed' },
  { value: 'User_aborted', label: 'Stopped by user' },
];

export const FAILURE_REASON_OPTIONS = [
  { value: 'no_response', label: 'Car not responding' },
  { value: 'can_error', label: 'CAN bus error' },
  { value: 'adapter_garbled', label: 'Adapter replies garbled' },
  { value: 'adapter_lost', label: 'Adapter disconnected' },
  { value: 'nothing_sent', label: "Scan didn't start (adapter)" },
  { value: 'command_fetch_failed', label: "Couldn't load commands" },
  { value: 'clear_not_confirmed', label: 'Clear not confirmed' },
  { value: 'clear_refused', label: 'Clear refused by car' },
  { value: 'adapter_engine_only', label: 'Adapter reads engine only' },
  // Unfinished scans (Stopped by user)
  { value: 'left_screen', label: 'Left the scan screen' },
  { value: 'app_closed', label: 'App closed during scan' },
  { value: 'stopped_early', label: 'Stopped before any reply' },
];

const MODULE_STATUS_LABELS: Record<string, string> = {
  communicated: 'Answered',
  no_communication: 'No answer',
  not_scanned: 'Not scanned',
};

const labelFrom = (options: { value: string; label: string }[], value?: string | null) =>
  value ? options.find((o) => o.value === value)?.label ?? value : null;

export const failureReasonLabel = (value?: string | null) => labelFrom(FAILURE_REASON_OPTIONS, value);

export const scanEndedLabel = (value?: string | null) => labelFrom(SCAN_ENDED_OPTIONS, value);

export const moduleStatusLabel = (status: string) => MODULE_STATUS_LABELS[status] ?? status;

export const moduleStatusClass = (status: string) =>
  status === 'communicated'
    ? 'bg-green-100 text-green-800'
    : status === 'no_communication'
    ? 'bg-yellow-100 text-yellow-800'
    : 'bg-gray-100 text-gray-600';

// "3 of 12 answered" over the systems that were actually asked; null for older scans.
export const systemsSummary = (moduleStatus?: ModuleStatusItem[] | null) => {
  if (!Array.isArray(moduleStatus) || moduleStatus.length === 0) return null;
  const scanned = moduleStatus.filter((m) => m.status !== 'not_scanned');
  const answered = scanned.filter((m) => m.status === 'communicated').length;
  return `${answered} of ${scanned.length} answered`;
};
