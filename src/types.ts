export type TabId = 'messen' | 'verlauf' | 'medikamente' | 'bericht';

export type MoodType = 'gut' | 'geht_so' | 'unwohl';
export type ActivityState = 'rest' | 'activity';
export type MedicationForm = 'tablet' | 'aerosol';
export type MedicationSchedule = 'fixed' | 'as_needed';

export interface BloodPressureEntry {
  id: string;
  timestamp: string; // ISO string
  systolic: number;
  diastolic: number;
  pulse: number;
  state: ActivityState;
  mood?: MoodType;
  note?: string;
  isFollowUp?: boolean;
  previousReadingId?: string;
}

export interface Medication {
  id: string;
  name: string;
  form: MedicationForm;
  schedule: MedicationSchedule;
  defaultTime?: string;
}

export interface MedicationLog {
  id: string;
  timestamp: string; // ISO string
  medicationId: string;
  medicationName: string;
  form: MedicationForm;
  amount: number; // 0.5, 1, 1.5, 2 for tablets; 1, 2, 3 for aerosol
  unitLabel: string;
}

export interface SymptomNote {
  id: string;
  timestamp: string; // ISO string
  mood: MoodType;
  text: string;
}

export interface ReminderState {
  targetTimestamp: number;
  reason: string;
  previousReadingId?: string;
  snoozed?: boolean;
}

export interface AppSettings {
  voiceEnabled: boolean;
  geminiApiKey: string;
  emergencyName: string;
  emergencyPhone: string;
  lastBackupAt?: string;
}

export interface AppData {
  readings: BloodPressureEntry[];
  medications: Medication[];
  medicationLogs: MedicationLog[];
  symptomNotes: SymptomNote[];
  settings: AppSettings;
  reminder: ReminderState | null;
}

export type PendingConfirmation =
  | {
      type: 'reading';
      systolic: number;
      diastolic: number;
      pulse: number;
      state: ActivityState;
      source: 'voice' | 'camera' | 'numpad';
    }
  | {
      type: 'medication';
      medicationId: string;
      medicationName: string;
      form: MedicationForm;
      amount: number;
      unitLabel: string;
      source: 'voice' | 'button';
    };
