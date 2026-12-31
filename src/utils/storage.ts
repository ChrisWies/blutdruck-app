import { AppData, Medication } from '../types';

const STORAGE_KEY = 'blutdruck_tagebuch_v1';

export const DEFAULT_MEDICATIONS: Medication[] = [
  {
    id: 'med-morgen',
    name: 'Morgentablette',
    form: 'tablet',
    schedule: 'fixed',
    defaultTime: 'Morgens',
  },
  {
    id: 'med-abend',
    name: 'Abendtablette',
    form: 'tablet',
    schedule: 'fixed',
    defaultTime: 'Abends',
  },
  {
    id: 'med-asthma',
    name: 'Asthma-Spray',
    form: 'aerosol',
    schedule: 'as_needed',
    defaultTime: 'Bei Bedarf',
  },
];

export const DEFAULT_DATA: AppData = {
  readings: [],
  medications: DEFAULT_MEDICATIONS,
  medicationLogs: [],
  symptomNotes: [],
  settings: {
    voiceEnabled: true,
    geminiApiKey: '',
    emergencyName: '',
    emergencyPhone: '',
  },
  reminder: null,
};

export function loadAppData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const parsed = JSON.parse(raw) as Partial<AppData>;
    return {
      readings: Array.isArray(parsed.readings) ? parsed.readings : [],
      medications:
        Array.isArray(parsed.medications) && parsed.medications.length > 0
          ? parsed.medications
          : structuredClone(DEFAULT_MEDICATIONS),
      medicationLogs: Array.isArray(parsed.medicationLogs) ? parsed.medicationLogs : [],
      symptomNotes: Array.isArray(parsed.symptomNotes) ? parsed.symptomNotes : [],
      settings: {
        voiceEnabled: parsed.settings?.voiceEnabled ?? true,
        geminiApiKey: parsed.settings?.geminiApiKey ?? '',
        emergencyName: parsed.settings?.emergencyName ?? '',
        emergencyPhone: parsed.settings?.emergencyPhone ?? '',
        lastBackupAt: parsed.settings?.lastBackupAt,
      },
      reminder: parsed.reminder ?? null,
    };
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function exportBackupJson(data: AppData): void {
  const payload = {
    app: 'Mein Blutdruck-Tagebuch',
    version: 1,
    exportedAt: new Date().toISOString(),
    data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `blutdruck-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseBackupJson(jsonText: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonText);
    const candidate = parsed?.data ? parsed.data : parsed;
    if (
      !candidate ||
      !Array.isArray(candidate.readings) ||
      !Array.isArray(candidate.medications)
    ) {
      return null;
    }
    return {
      readings: candidate.readings,
      medications: candidate.medications,
      medicationLogs: Array.isArray(candidate.medicationLogs)
        ? candidate.medicationLogs
        : [],
      symptomNotes: Array.isArray(candidate.symptomNotes)
        ? candidate.symptomNotes
        : [],
      settings: {
        voiceEnabled: candidate.settings?.voiceEnabled ?? true,
        geminiApiKey: candidate.settings?.geminiApiKey ?? '',
        emergencyName: candidate.settings?.emergencyName ?? '',
        emergencyPhone: candidate.settings?.emergencyPhone ?? '',
        lastBackupAt: new Date().toISOString(),
      },
      reminder: candidate.reminder ?? null,
    };
  } catch {
    return null;
  }
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
