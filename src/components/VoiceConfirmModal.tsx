import React, { useEffect, useRef, useState } from 'react';
import { Mic, Volume2, Check, RotateCcw } from 'lucide-react';
import { PendingConfirmation } from '../types';
import {
  isSpeechRecognitionSupported,
  listenOnce,
  speakText,
  stopSpeaking,
} from '../utils/speech';
import { classifyYesNo } from '../utils/parser';

interface VoiceConfirmModalProps {
  pending: PendingConfirmation;
  voiceEnabled: boolean;
  onConfirm: () => void;
  onReject: () => void;
}

export const VoiceConfirmModal: React.FC<VoiceConfirmModalProps> = ({
  pending,
  voiceEnabled,
  onConfirm,
  onReject,
}) => {
  const [listening, setListening] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [heardText, setHeardText] = useState<string>('');
  const cancelListenRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  const spokenPrompt =
    pending.type === 'reading'
      ? `Ich habe verstanden: Oberer Wert ${pending.systolic}, unterer Wert ${pending.diastolic}, Puls ${pending.pulse}. Ist das richtig?`
      : `Alles klar, ${pending.unitLabel} ${pending.medicationName} eingetragen. Ist das richtig?`;

  const runPromptAndListen = async () => {
    cancelListenRef.current?.();
    setHeardText('');
    setSecondsLeft(5);

    await speakText(spokenPrompt, voiceEnabled);
    if (!mountedRef.current) return;

    if (!isSpeechRecognitionSupported()) return;

    setListening(true);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 1 ? prev - 1 : 1));
    }, 1000);

    const { promise, cancel } = listenOnce({
      timeoutMs: 5000,
      onEnd: () => {
        clearInterval(interval);
        if (mountedRef.current) setListening(false);
      },
    });
    cancelListenRef.current = cancel;

    const transcript = await promise;
    clearInterval(interval);
    if (!mountedRef.current) return;
    setListening(false);

    if (transcript) {
      setHeardText(transcript);
      const decision = classifyYesNo(transcript);
      if (decision === 'yes') {
        onConfirm();
      } else if (decision === 'no') {
        onReject();
      }
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    runPromptAndListen();

    return () => {
      mountedRef.current = false;
      cancelListenRef.current?.();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 bg-black/65 z-50 flex items-end sm:items-center justify-center p-3">
      <div className="w-full max-w-md bg-white rounded-3xl p-5 border-4 border-blue-700 shadow-2xl space-y-4">
        <div className="flex items-center gap-3">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center shrink-0 ${
              listening
                ? 'bg-blue-700 text-white mic-pulse'
                : 'bg-blue-100 text-blue-800'
            }`}
          >
            <Mic className="w-7 h-7" />
          </div>
          <div>
            <div className="text-sm font-extrabold uppercase tracking-wide text-blue-800">
              {listening
                ? `Höre zu (noch ${secondsLeft} Sek.)…`
                : 'Bitte bestätigen'}
            </div>
            <div className="text-[20px] font-extrabold text-[#111827]">
              Ist das richtig?
            </div>
          </div>
        </div>

        <div className="bg-[#FAF9F6] border-2 border-slate-300 rounded-2xl p-4 text-center space-y-1">
          {pending.type === 'reading' ? (
            <>
              <div className="text-[36px] font-black text-[#111827] tabular-nums">
                {pending.systolic} / {pending.diastolic}
              </div>
              <div className="text-[22px] font-extrabold text-rose-700">
                Puls {pending.pulse} ·{' '}
                {pending.state === 'rest' ? 'Ruhezustand' : 'Nach Bewegung'}
              </div>
            </>
          ) : (
            <>
              <div className="text-[28px] font-black text-[#111827]">
                {pending.unitLabel}
              </div>
              <div className="text-[22px] font-extrabold text-indigo-800">
                {pending.medicationName}
              </div>
            </>
          )}
          {heardText && (
            <div className="text-sm font-semibold text-slate-600 pt-1">
              Verstanden: „{heardText}“
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={runPromptAndListen}
          className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-[#111827] font-bold text-base flex items-center justify-center gap-2"
        >
          <Volume2 className="w-5 h-5" />
          Nochmal vorlesen
        </button>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              cancelListenRef.current?.();
              stopSpeaking();
              onConfirm();
            }}
            className="py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[20px] flex items-center justify-center gap-2 shadow-md"
          >
            <Check className="w-6 h-6" />
            Ja, stimmt
          </button>

          <button
            type="button"
            onClick={() => {
              cancelListenRef.current?.();
              stopSpeaking();
              onReject();
            }}
            className="py-4 rounded-2xl bg-rose-700 hover:bg-rose-800 text-white font-black text-[20px] flex items-center justify-center gap-2 shadow-md"
          >
            <RotateCcw className="w-6 h-6" />
            Nein, nochmal
          </button>
        </div>
      </div>
    </div>
  );
};
