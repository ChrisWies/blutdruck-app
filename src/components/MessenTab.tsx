import React, { useRef, useState } from 'react';
import {
  Mic,
  Camera,
  Keyboard,
  Volume2,
  Pill,
  Wind,
  Phone,
  Clock,
  MessageSquare,
  Armchair,
  Footprints,
} from 'lucide-react';
import {
  ActivityState,
  AppData,
  BloodPressureEntry,
  MoodType,
  PendingConfirmation,
} from '../types';
import { analyzeBloodPressurePhoto } from '../utils/geminiVision';
import {
  isSpeechRecognitionSupported,
  listenOnce,
  speakText,
} from '../utils/speech';
import { parseVoiceInput } from '../utils/parser';

interface MessenTabProps {
  data: AppData;
  activityState: ActivityState;
  setActivityState: (state: ActivityState) => void;
  selectedMood: MoodType;
  onSelectMood: (mood: MoodType, askNote: boolean) => void;
  onOpenNumpad: () => void;
  onPendingConfirm: (pending: PendingConfirmation) => void;
  onSaveSymptomNote: (mood: MoodType, text: string) => void;
  onScheduleReminder: (minutes: number, previousReadingId?: string) => void;
  onGoToMedications: () => void;
  feedbackBanner: {
    type: 'green' | 'high' | 'low' | 'improved';
    message: string;
    reading?: BloodPressureEntry;
  } | null;
  onClearFeedback: () => void;
}

export const MessenTab: React.FC<MessenTabProps> = ({
  data,
  activityState,
  setActivityState,
  selectedMood,
  onSelectMood,
  onOpenNumpad,
  onPendingConfirm,
  onSaveSymptomNote,
  onScheduleReminder,
  onGoToMedications,
  feedbackBanner,
  onClearFeedback,
}) => {
  const [voiceListening, setVoiceListening] = useState(false);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [statusError, setStatusError] = useState('');
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteListening, setNoteListening] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const latestReading = data.readings[0] || null;

  // Notfall-Komfort: extrem hoch (>180/110) oder sehr niedrig (<90/55) UND Unwohl
  const isExtremeReading =
    latestReading &&
    (latestReading.systolic > 180 ||
      latestReading.diastolic > 110 ||
      latestReading.systolic < 90 ||
      latestReading.diastolic < 55);
  const showEmergencyButton = Boolean(isExtremeReading && selectedMood === 'unwohl');

  const handleVoiceInput = async () => {
    setStatusError('');
    if (!isSpeechRecognitionSupported()) {
      setStatusError(
        'Spracheingabe wird in diesem Browser leider nicht unterstützt. Bitte „Eintippen“ nutzen.'
      );
      return;
    }

    setVoiceListening(true);
    const { promise } = listenOnce({
      timeoutMs: 9000,
      onEnd: () => setVoiceListening(false),
    });

    const transcript = await promise;
    setVoiceListening(false);

    if (!transcript) {
      setStatusError(
        'Ich habe leider nichts verstanden. Bitte noch einmal versuchen oder eintippen.'
      );
      return;
    }

    const parsed = parseVoiceInput(transcript, data.medications);
    if (parsed.kind === 'reading' && parsed.systolic && parsed.diastolic && parsed.pulse) {
      onPendingConfirm({
        type: 'reading',
        systolic: parsed.systolic,
        diastolic: parsed.diastolic,
        pulse: parsed.pulse,
        state: activityState,
        source: 'voice',
      });
    } else if (
      parsed.kind === 'medication' &&
      parsed.medication &&
      parsed.amount &&
      parsed.unitLabel
    ) {
      onPendingConfirm({
        type: 'medication',
        medicationId: parsed.medication.id,
        medicationName: parsed.medication.name,
        form: parsed.medication.form,
        amount: parsed.amount,
        unitLabel: parsed.unitLabel,
        source: 'voice',
      });
    } else {
      setStatusError(
        `Verstanden: „${transcript}“ – bitte z. B. „135 zu 85 Puls 70“ oder „halbe Morgentablette“ sagen.`
      );
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStatusError('');
    setPhotoLoading(true);
    try {
      const result = await analyzeBloodPressurePhoto(file, data.settings.geminiApiKey);
      onPendingConfirm({
        type: 'reading',
        systolic: result.systolic,
        diastolic: result.diastolic,
        pulse: result.pulse,
        state: activityState,
        source: 'camera',
      });
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Foto-Erkennung fehlgeschlagen.');
    } finally {
      setPhotoLoading(false);
    }
  };

  const startSymptomNoteFlow = async (moodForNote: MoodType) => {
    setNoteText('');
    setNoteModalOpen(true);
    await speakText(
      'Möchtest du kurz erzählen, was los ist? Ich schreibe es für dich auf.',
      data.settings.voiceEnabled
    );

    if (isSpeechRecognitionSupported()) {
      setNoteListening(true);
      const { promise } = listenOnce({
        timeoutMs: 10000,
        onEnd: () => setNoteListening(false),
      });
      const transcript = await promise;
      setNoteListening(false);
      if (transcript) {
        setNoteText(transcript);
      }
    }
    onSelectMood(moodForNote, false);
  };

  const handleMoodClick = (mood: MoodType) => {
    onSelectMood(mood, mood !== 'gut');
    if (mood === 'geht_so' || mood === 'unwohl') {
      startSymptomNoteFlow(mood);
    }
  };

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="space-y-4">
      {/* Notfall-Komfort Button (nur bei Extremwert + Unwohl) */}
      {showEmergencyButton && (
        <div className="bg-rose-50 border-4 border-rose-600 rounded-3xl p-4 space-y-3 shadow-lg">
          <div className="text-[20px] font-black text-rose-900 text-center">
            Dein Wert ist sehr auffällig und du fühlst dich unwohl.
          </div>
          {data.settings.emergencyPhone ? (
            <a
              href={`tel:${data.settings.emergencyPhone.replace(/\s+/g, '')}`}
              className="w-full py-4 px-4 rounded-2xl bg-rose-700 hover:bg-rose-800 text-white font-black text-[20px] flex items-center justify-center gap-3 shadow-md"
            >
              <Phone className="w-7 h-7" />
              Angehörigen anrufen
              {data.settings.emergencyName ? ` (${data.settings.emergencyName})` : ''}
            </a>
          ) : (
            <div className="text-center text-base font-bold text-rose-900">
              Bitte rufe eine vertraute Person an oder hinterlege eine Nummer in den Einstellungen (⚙).
            </div>
          )}
        </div>
      )}

      {/* Rückmelde-Karte nach Messung (Beruhigung & Schlummer-Timer) */}
      {feedbackBanner && (
        <div
          className={`rounded-3xl p-4 border-2 shadow-sm space-y-3 ${
            feedbackBanner.type === 'green' || feedbackBanner.type === 'improved'
              ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
              : 'bg-amber-50 border-amber-500 text-amber-950'
          }`}
        >
          <p className="text-[19px] font-bold leading-snug">{feedbackBanner.message}</p>

          <button
            type="button"
            onClick={() => speakText(feedbackBanner.message, true)}
            className="w-full py-2.5 px-3 rounded-xl bg-white/80 border border-slate-300 text-[#111827] font-bold text-base flex items-center justify-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            Nochmal vorlesen
          </button>

          {(feedbackBanner.type === 'high' || feedbackBanner.type === 'low') && (
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  onScheduleReminder(10, feedbackBanner.reading?.id);
                  onClearFeedback();
                }}
                className="py-3 rounded-xl bg-blue-700 text-white font-extrabold text-lg flex items-center justify-center gap-1.5"
              >
                <Clock className="w-5 h-5" /> 10 Min.
              </button>
              <button
                type="button"
                onClick={() => {
                  onScheduleReminder(30, feedbackBanner.reading?.id);
                  onClearFeedback();
                }}
                className="py-3 rounded-xl bg-blue-700 text-white font-extrabold text-lg flex items-center justify-center gap-1.5"
              >
                <Clock className="w-5 h-5" /> 30 Min.
              </button>
              <button
                type="button"
                onClick={() => {
                  onScheduleReminder(60, feedbackBanner.reading?.id);
                  onClearFeedback();
                }}
                className="py-3 rounded-xl bg-blue-100 border-2 border-blue-600 text-blue-950 font-extrabold text-lg flex items-center justify-center gap-1.5"
              >
                <Clock className="w-5 h-5" /> 1 Std.
              </button>
              <button
                type="button"
                onClick={onClearFeedback}
                className="py-3 rounded-xl bg-white border-2 border-slate-300 text-[#111827] font-bold text-lg"
              >
                Heute nicht
              </button>
            </div>
          )}
        </div>
      )}

      {/* Letzte Messung */}
      {latestReading && (
        <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-slate-600">
              Letzte Messung ({formatTime(latestReading.timestamp)} Uhr)
            </span>
            <span
              className={`px-3 py-1 rounded-full text-sm font-extrabold border ${
                latestReading.systolic < 135 &&
                latestReading.diastolic < 85 &&
                latestReading.systolic >= 100
                  ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                  : 'bg-amber-100 text-amber-950 border-amber-400'
              }`}
            >
              {latestReading.systolic < 135 &&
              latestReading.diastolic < 85 &&
              latestReading.systolic >= 100
                ? 'Im Zielbereich'
                : 'Beobachten'}
            </span>
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="text-[36px] font-black tracking-tight text-[#111827] tabular-nums">
              {latestReading.systolic} / {latestReading.diastolic}
            </span>
            <span className="text-lg font-bold text-slate-600">mmHg</span>
            <span className="ml-auto text-[26px] font-extrabold text-rose-700 tabular-nums">
              ♥ {latestReading.pulse}
            </span>
          </div>
          <button
            type="button"
            onClick={() =>
              speakText(
                `Deine letzte Messung war ${latestReading.systolic} zu ${latestReading.diastolic}, Puls ${latestReading.pulse}.`,
                true
              )
            }
            className="w-full py-2.5 px-3 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#111827] font-bold text-base flex items-center justify-center gap-2"
          >
            <Volume2 className="w-5 h-5" />
            Nochmal vorlesen
          </button>
        </div>
      )}

      {/* Aktiver Schlummer-Timer Hinweis */}
      {data.reminder && (
        <div className="bg-blue-50 border-2 border-blue-500 rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-blue-950 font-bold text-base">
            <Clock className="w-6 h-6 text-blue-700 shrink-0" />
            <span>
              Erinnerung geplant für{' '}
              {new Date(data.reminder.targetTimestamp).toLocaleTimeString('de-DE', {
                hour: '2-digit',
                minute: '2-digit',
              })}{' '}
              Uhr
            </span>
          </div>
        </div>
      )}

      {/* 3 Große Eingabe-Buttons */}
      <div className="space-y-3">
        <h2 className="text-[20px] font-extrabold text-[#111827]">
          Blutdruck &amp; Puls eintragen
        </h2>

        <button
          type="button"
          onClick={handleVoiceInput}
          disabled={voiceListening}
          className={`w-full py-4 px-5 rounded-3xl text-white shadow-md flex items-center gap-4 text-left transition ${
            voiceListening
              ? 'bg-blue-800 ring-4 ring-blue-300'
              : 'bg-blue-700 hover:bg-blue-800'
          }`}
        >
          <span
            className={`w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center shrink-0 ${
              voiceListening ? 'mic-pulse' : ''
            }`}
          >
            <Mic className="w-8 h-8" />
          </span>
          <div>
            <div className="text-[22px] font-black leading-tight">
              {voiceListening ? 'Ich höre zu…' : 'Einsprechen'}
            </div>
            <div className="text-sm text-blue-100 font-semibold">
              z. B. „140 zu 85 Puls 70“ oder „halbe Morgentablette“
            </div>
          </div>
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={photoLoading}
            className="py-4 px-3 rounded-3xl bg-teal-700 hover:bg-teal-800 text-white shadow-md flex flex-col items-center justify-center gap-1.5 text-center"
          >
            <Camera className="w-9 h-9" />
            <span className="text-[19px] font-black leading-tight">
              {photoLoading ? 'Lese ab…' : 'Foto machen'}
            </span>
            <span className="text-xs text-teal-100 font-semibold">
              Gerät abfotografieren
            </span>
          </button>
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handlePhotoChange}
          />

          <button
            type="button"
            onClick={onOpenNumpad}
            className="py-4 px-3 rounded-3xl bg-slate-800 hover:bg-slate-900 text-white shadow-md flex flex-col items-center justify-center gap-1.5 text-center"
          >
            <Keyboard className="w-9 h-9" />
            <span className="text-[19px] font-black leading-tight">Eintippen</span>
            <span className="text-xs text-slate-200 font-semibold">
              Große Zahlentasten
            </span>
          </button>
        </div>

        {statusError && (
          <div className="p-3.5 rounded-2xl bg-rose-100 border-2 border-rose-400 text-rose-950 font-bold text-base">
            {statusError}
          </div>
        )}
      </div>

      {/* Befinden & Ruhezustand */}
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-extrabold text-[#111827]">
            Wie fühlst du dich?
          </h2>
          <button
            type="button"
            onClick={() =>
              setActivityState(activityState === 'rest' ? 'activity' : 'rest')
            }
            className={`px-3.5 py-2 rounded-xl text-sm font-extrabold border-2 flex items-center gap-1.5 ${
              activityState === 'rest'
                ? 'border-blue-700 bg-blue-50 text-blue-950'
                : 'border-amber-600 bg-amber-50 text-amber-950'
            }`}
          >
            {activityState === 'rest' ? (
              <>
                <Armchair className="w-4 h-4" /> Ruhezustand
              </>
            ) : (
              <>
                <Footprints className="w-4 h-4" /> Nach Bewegung
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={() => handleMoodClick('gut')}
            className={`py-3.5 rounded-2xl border-2 flex flex-col items-center gap-1 font-extrabold text-lg transition ${
              selectedMood === 'gut'
                ? 'border-emerald-700 bg-emerald-100 text-emerald-950 ring-2 ring-emerald-400'
                : 'border-emerald-300 bg-emerald-50/60 text-emerald-950'
            }`}
          >
            <span className="text-3xl">😊</span>
            <span>Gut</span>
          </button>
          <button
            type="button"
            onClick={() => handleMoodClick('geht_so')}
            className={`py-3.5 rounded-2xl border-2 flex flex-col items-center gap-1 font-extrabold text-lg transition ${
              selectedMood === 'geht_so'
                ? 'border-amber-600 bg-amber-100 text-amber-950 ring-2 ring-amber-400'
                : 'border-amber-300 bg-amber-50/60 text-amber-950'
            }`}
          >
            <span className="text-3xl">😐</span>
            <span>Geht so</span>
          </button>
          <button
            type="button"
            onClick={() => handleMoodClick('unwohl')}
            className={`py-3.5 rounded-2xl border-2 flex flex-col items-center gap-1 font-extrabold text-lg transition ${
              selectedMood === 'unwohl'
                ? 'border-rose-700 bg-rose-100 text-rose-950 ring-2 ring-rose-400'
                : 'border-rose-300 bg-rose-50/60 text-rose-950'
            }`}
          >
            <span className="text-3xl">😟</span>
            <span>Unwohl</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => startSymptomNoteFlow(selectedMood)}
          className="w-full py-3.5 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 text-[#111827] font-extrabold text-lg flex items-center justify-center gap-2"
        >
          <MessageSquare className="w-5 h-5" />
          Kurze Notiz einsprechen
        </button>
      </div>

      {/* Schnellzugriff Medikamente */}
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 space-y-2.5 shadow-sm">
        <h2 className="text-[20px] font-extrabold text-[#111827]">
          Medikamente schnell eintragen
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onGoToMedications}
            className="py-3.5 px-3 rounded-2xl bg-indigo-50 border-2 border-indigo-600 text-indigo-950 font-extrabold text-lg flex items-center justify-center gap-2"
          >
            <Pill className="w-6 h-6" />
            Tablette
          </button>
          <button
            type="button"
            onClick={onGoToMedications}
            className="py-3.5 px-3 rounded-2xl bg-sky-50 border-2 border-sky-600 text-sky-950 font-extrabold text-lg flex items-center justify-center gap-2"
          >
            <Wind className="w-6 h-6" />
            Asthma-Spray
          </button>
        </div>
      </div>

      {/* Modal für gesprochene / getippte Symptom-Notiz */}
      {noteModalOpen && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 border-2 border-slate-700 shadow-2xl space-y-4">
            <h3 className="text-[22px] font-extrabold text-[#111827]">
              {noteListening ? '🎤 Ich höre zu…' : 'Kurze Notiz aufschreiben'}
            </h3>
            <p className="text-base text-slate-600">
              Du kannst einfach sprechen oder hier etwas eintippen:
            </p>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="z. B. Etwas schwindelig nach dem Aufstehen…"
              className="w-full p-3 rounded-2xl border-2 border-slate-300 text-lg bg-[#FAF9F6]"
            />
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setNoteModalOpen(false)}
                className="py-3.5 rounded-2xl bg-slate-200 text-[#111827] font-extrabold text-lg"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => {
                  if (noteText.trim()) {
                    onSaveSymptomNote(selectedMood, noteText.trim());
                  }
                  setNoteModalOpen(false);
                }}
                className="py-3.5 rounded-2xl bg-emerald-700 text-white font-extrabold text-lg"
              >
                Speichern
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
