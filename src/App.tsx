import { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Pill,
  FileText,
  Volume2,
  VolumeX,
  Settings,
  RotateCcw,
  Heart,
} from 'lucide-react';
import {
  ActivityState,
  AppData,
  BloodPressureEntry,
  Medication,
  MedicationLog,
  MoodType,
  PendingConfirmation,
  TabId,
} from './types';
import { createId, loadAppData, saveAppData } from './utils/storage';
import { speakText } from './utils/speech';
import { MessenTab } from './components/MessenTab';
import { VerlaufTab } from './components/VerlaufTab';
import { MedikamenteTab } from './components/MedikamenteTab';
import { ArztBerichtTab } from './components/ArztBerichtTab';
import { NumpadModal } from './components/NumpadModal';
import { VoiceConfirmModal } from './components/VoiceConfirmModal';
import { ReminderAlarmModal } from './components/ReminderAlarmModal';
import { SettingsModal } from './components/SettingsModal';

const GREEN_PRAISE = [
  'Wunderbar, deine Werte sind heute richtig schön im grünen Bereich!',
  'Sehr gut! Dein Blutdruck ist ganz ruhig und genau im Zielbereich.',
  'Prima gemacht, alles sieht entspannt und gesund aus.',
];

export function App() {
  const [data, setData] = useState<AppData>(() => loadAppData());
  const [activeTab, setActiveTab] = useState<TabId>('messen');
  const [activityState, setActivityState] = useState<ActivityState>('rest');
  const [selectedMood, setSelectedMood] = useState<MoodType>('gut');
  const [numpadOpen, setNumpadOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmation | null>(null);
  const [alarmOpen, setAlarmOpen] = useState(false);

  const [undoItem, setUndoItem] = useState<{
    kind: 'reading' | 'med';
    id: string;
    label: string;
    secondsLeft: number;
  } | null>(null);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'green' | 'high' | 'low' | 'improved';
    message: string;
    reading?: BloodPressureEntry;
  } | null>(null);

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  // Undo 10-second countdown
  useEffect(() => {
    if (!undoItem) return;
    const timer = setInterval(() => {
      setUndoItem((prev) => {
        if (!prev) return null;
        if (prev.secondsLeft <= 1) return null;
        return { ...prev, secondsLeft: prev.secondsLeft - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [undoItem !== null]);

  // Check reminder timestamp every 5 seconds (survives Android screen sleep)
  useEffect(() => {
    if (!data.reminder) return;
    const check = () => {
      if (data.reminder && Date.now() >= data.reminder.targetTimestamp && !alarmOpen) {
        setAlarmOpen(true);
        if ('Notification' in window && Notification.permission === 'granted') {
          try {
            new Notification('Mein Blutdruck-Tagebuch', {
              body: 'Hallo, sollen wir jetzt noch einmal messen?',
            });
          } catch {
            // ignore
          }
        }
      }
    };
    check();
    const interval = setInterval(check, 5000);
    return () => clearInterval(interval);
  }, [data.reminder, alarmOpen]);

  const toggleVoice = () => {
    setData((prev) => ({
      ...prev,
      settings: { ...prev.settings, voiceEnabled: !prev.settings.voiceEnabled },
    }));
  };

  const evaluateReadingFeedback = (
    newReading: BloodPressureEntry,
    previousReading?: BloodPressureEntry
  ) => {
    const isGreen =
      newReading.systolic < 135 &&
      newReading.diastolic < 85 &&
      newReading.systolic >= 100 &&
      newReading.diastolic >= 60;
    const isHigh = newReading.systolic >= 140 || newReading.diastolic >= 90;
    const isLow = newReading.systolic < 100 || newReading.diastolic < 60;

    let type: 'green' | 'high' | 'low' | 'improved' = 'green';
    let message = '';

    if (
      previousReading &&
      newReading.systolic < previousReading.systolic - 5 &&
      !isHigh
    ) {
      type = 'improved';
      message =
        'Na siehst du, deine Werte haben sich schon wieder schön beruhigt!';
    } else if (isHigh) {
      type = 'high';
      message = previousReading
        ? 'Dein Wert ist noch etwas erhöht. Ruh dich gerne ein bisschen aus – sollen wir in 30 Minuten noch einmal messen?'
        : 'Dein Wert ist gerade etwas höher. Soll ich dich in 10 Minuten, in 30 Minuten oder in einer Stunde noch einmal ans Nachmessen erinnern?';
    } else if (isLow) {
      type = 'low';
      message =
        'Dein Wert ist heute recht niedrig. Trink gerne ein Glas Wasser und ruh dich kurz aus. Soll ich dich ans Nachmessen erinnern?';
    } else if (isGreen) {
      type = 'green';
      message = GREEN_PRAISE[Math.floor(Math.random() * GREEN_PRAISE.length)];
    } else {
      type = 'green';
      message = 'Deine Messung wurde gespeichert. Alles ist im ruhigen Bereich.';
    }

    setFeedbackBanner({ type, message, reading: newReading });
    speakText(message, data.settings.voiceEnabled);
  };

  const handleConfirmPending = () => {
    if (!pendingConfirm) return;

    if (pendingConfirm.type === 'reading') {
      const prevReading = data.reminder?.previousReadingId
        ? data.readings.find((r) => r.id === data.reminder?.previousReadingId)
        : undefined;

      const entry: BloodPressureEntry = {
        id: createId('bp'),
        timestamp: new Date().toISOString(),
        systolic: pendingConfirm.systolic,
        diastolic: pendingConfirm.diastolic,
        pulse: pendingConfirm.pulse,
        state: pendingConfirm.state,
        mood: selectedMood,
        isFollowUp: Boolean(prevReading),
        previousReadingId: prevReading?.id,
      };

      setData((prev) => ({
        ...prev,
        readings: [entry, ...prev.readings],
        reminder: null,
      }));
      setUndoItem({
        kind: 'reading',
        id: entry.id,
        label: `${entry.systolic}/${entry.diastolic}, Puls ${entry.pulse}`,
        secondsLeft: 10,
      });
      setPendingConfirm(null);
      evaluateReadingFeedback(entry, prevReading);
    } else {
      const log: MedicationLog = {
        id: createId('mlog'),
        timestamp: new Date().toISOString(),
        medicationId: pendingConfirm.medicationId,
        medicationName: pendingConfirm.medicationName,
        form: pendingConfirm.form,
        amount: pendingConfirm.amount,
        unitLabel: pendingConfirm.unitLabel,
      };
      setData((prev) => ({
        ...prev,
        medicationLogs: [log, ...prev.medicationLogs],
      }));
      setUndoItem({
        kind: 'med',
        id: log.id,
        label: `${log.unitLabel} ${log.medicationName}`,
        secondsLeft: 10,
      });
      setPendingConfirm(null);
      speakText('Alles klar, ist eingetragen.', data.settings.voiceEnabled);
    }
  };

  const handleRejectPending = () => {
    const source = pendingConfirm?.source;
    setPendingConfirm(null);
    if (source === 'numpad') {
      setNumpadOpen(true);
    }
  };

  const handleUndo = () => {
    if (!undoItem) return;
    if (undoItem.kind === 'reading') {
      setData((prev) => ({
        ...prev,
        readings: prev.readings.filter((r) => r.id !== undoItem.id),
      }));
      setFeedbackBanner(null);
    } else {
      setData((prev) => ({
        ...prev,
        medicationLogs: prev.medicationLogs.filter((m) => m.id !== undoItem.id),
      }));
    }
    setUndoItem(null);
  };

  const scheduleReminder = (minutes: number, previousReadingId?: string) => {
    const targetTimestamp = Date.now() + minutes * 60 * 1000;
    setData((prev) => ({
      ...prev,
      reminder: {
        targetTimestamp,
        reason: 'Nachmessen',
        previousReadingId,
      },
    }));
    speakText(
      `In Ordnung, ich erinnere dich in ${minutes} Minuten.`,
      data.settings.voiceEnabled
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#111827] flex flex-col max-w-xl mx-auto">
      {/* Feste Kopfzeile */}
      <header className="sticky top-0 z-30 bg-white border-b-2 border-slate-300 px-4 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6 fill-current" />
          </div>
          <div className="leading-tight truncate">
            <h1 className="font-black text-[19px] text-[#111827] truncate">
              Mein Tagebuch
            </h1>
            <div className="text-xs font-bold text-slate-600">
              {new Date().toLocaleDateString('de-DE', {
                weekday: 'short',
                day: '2-digit',
                month: '2-digit',
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={toggleVoice}
            className={`px-3 py-2 rounded-xl font-extrabold text-sm border-2 flex items-center gap-1.5 ${
              data.settings.voiceEnabled
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                : 'border-slate-500 bg-slate-100 text-slate-800'
            }`}
          >
            {data.settings.voiceEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5" />
            )}
            <span>{data.settings.voiceEnabled ? 'Stimme: AN' : 'Stimme: STUMM'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-10 h-10 rounded-xl border-2 border-slate-300 bg-slate-100 text-[#111827] flex items-center justify-center"
            aria-label="Einstellungen"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Hauptinhalt */}
      <main className="flex-1 p-4 pb-28">
        {activeTab === 'messen' && (
          <MessenTab
            data={data}
            activityState={activityState}
            setActivityState={setActivityState}
            selectedMood={selectedMood}
            onSelectMood={(mood) => setSelectedMood(mood)}
            onOpenNumpad={() => setNumpadOpen(true)}
            onPendingConfirm={(pending) => setPendingConfirm(pending)}
            onSaveSymptomNote={(mood, text) => {
              setData((prev) => ({
                ...prev,
                symptomNotes: [
                  {
                    id: createId('note'),
                    timestamp: new Date().toISOString(),
                    mood,
                    text,
                  },
                  ...prev.symptomNotes,
                ],
              }));
              speakText('Notiz gespeichert.', data.settings.voiceEnabled);
            }}
            onScheduleReminder={scheduleReminder}
            onGoToMedications={() => setActiveTab('medikamente')}
            feedbackBanner={feedbackBanner}
            onClearFeedback={() => setFeedbackBanner(null)}
          />
        )}

        {activeTab === 'verlauf' && (
          <VerlaufTab
            data={data}
            onUpdateReading={(id, sys, dia, pulse) => {
              setData((prev) => ({
                ...prev,
                readings: prev.readings.map((r) =>
                  r.id === id ? { ...r, systolic: sys, diastolic: dia, pulse } : r
                ),
              }));
            }}
            onDeleteReading={(id) => {
              setData((prev) => ({
                ...prev,
                readings: prev.readings.filter((r) => r.id !== id),
              }));
            }}
            onDeleteMedLog={(id) => {
              setData((prev) => ({
                ...prev,
                medicationLogs: prev.medicationLogs.filter((m) => m.id !== id),
              }));
            }}
            onDeleteSymptomNote={(id) => {
              setData((prev) => ({
                ...prev,
                symptomNotes: prev.symptomNotes.filter((n) => n.id !== id),
              }));
            }}
          />
        )}

        {activeTab === 'medikamente' && (
          <MedikamenteTab
            medications={data.medications}
            medicationLogs={data.medicationLogs}
            onPendingConfirm={(pending) => setPendingConfirm(pending)}
            onAddMedication={(med: Medication) => {
              setData((prev) => ({
                ...prev,
                medications: [...prev.medications, med],
              }));
            }}
            onDeleteMedication={(id) => {
              setData((prev) => ({
                ...prev,
                medications: prev.medications.filter((m) => m.id !== id),
              }));
            }}
          />
        )}

        {activeTab === 'bericht' && <ArztBerichtTab data={data} />}
      </main>

      {/* 10-Sekunden Rückgängig-Balken */}
      {undoItem && (
        <div className="fixed bottom-24 inset-x-0 z-40 px-4 max-w-xl mx-auto">
          <div className="bg-[#111827] text-white rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-2xl border-2 border-amber-400">
            <div className="text-base font-bold leading-snug">
              Gespeichert: {undoItem.label}
              <div className="text-xs text-slate-300">
                Noch {undoItem.secondsLeft} Sek. rückgängig möglich
              </div>
            </div>
            <button
              type="button"
              onClick={handleUndo}
              className="px-4 py-2.5 rounded-xl bg-amber-400 text-[#111827] font-black text-base flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-5 h-5" />
              Rückgängig
            </button>
          </div>
        </div>
      )}

      {/* Feste Bottom-Navigation mit genau 4 großen Tabs */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white border-t-2 border-slate-300 max-w-xl mx-auto grid grid-cols-4 h-20">
        {(
          [
            { id: 'messen', label: 'Messen', Icon: Activity },
            { id: 'verlauf', label: 'Verlauf', Icon: BarChart3 },
            { id: 'medikamente', label: 'Medikamente', Icon: Pill },
            { id: 'bericht', label: 'Arzt-Bericht', Icon: FileText },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-1 text-sm transition ${
                active
                  ? 'text-blue-700 bg-blue-50/80 border-t-4 border-blue-700 font-black'
                  : 'text-slate-700 font-bold'
              }`}
            >
              <Icon className="w-6 h-6" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      {numpadOpen && (
        <NumpadModal
          onComplete={(systolic, diastolic, pulse) => {
            setNumpadOpen(false);
            setPendingConfirm({
              type: 'reading',
              systolic,
              diastolic,
              pulse,
              state: activityState,
              source: 'numpad',
            });
          }}
          onCancel={() => setNumpadOpen(false)}
        />
      )}

      {pendingConfirm && (
        <VoiceConfirmModal
          pending={pendingConfirm}
          voiceEnabled={data.settings.voiceEnabled}
          onConfirm={handleConfirmPending}
          onReject={handleRejectPending}
        />
      )}

      {alarmOpen && (
        <ReminderAlarmModal
          voiceEnabled={data.settings.voiceEnabled}
          onMeasureNow={() => {
            setAlarmOpen(false);
            setActiveTab('messen');
          }}
          onSnooze30={() => {
            setAlarmOpen(false);
            scheduleReminder(30, data.reminder?.previousReadingId);
          }}
          onDismiss={() => {
            setAlarmOpen(false);
            setData((prev) => ({ ...prev, reminder: null }));
          }}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          data={data}
          onSaveSettings={(settings) =>
            setData((prev) => ({ ...prev, settings }))
          }
          onImportData={(imported) => setData(imported)}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
