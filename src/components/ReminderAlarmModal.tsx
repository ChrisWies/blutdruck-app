import React, { useEffect, useRef, useState } from 'react';
import { Bell, Clock, X, Check } from 'lucide-react';
import {
  isSpeechRecognitionSupported,
  listenOnce,
  playSoftGong,
  speakText,
  stopSpeaking,
} from '../utils/speech';
import { classifyYesNo } from '../utils/parser';

interface ReminderAlarmModalProps {
  voiceEnabled: boolean;
  onMeasureNow: () => void;
  onSnooze30: () => void;
  onDismiss: () => void;
}

export const ReminderAlarmModal: React.FC<ReminderAlarmModalProps> = ({
  voiceEnabled,
  onMeasureNow,
  onSnooze30,
  onDismiss,
}) => {
  const [stage, setStage] = useState<'initial' | 'snooze_offer'>('initial');
  const cancelRef = useRef<(() => void) | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    let stage1Timer: ReturnType<typeof setTimeout> | null = null;
    let stage2Timer: ReturnType<typeof setTimeout> | null = null;

    const runSequence = async () => {
      playSoftGong();
      await speakText('Hallo, sollen wir jetzt noch einmal messen?', voiceEnabled);
      if (!mountedRef.current) return;

      if (isSpeechRecognitionSupported()) {
        const { promise, cancel } = listenOnce({ timeoutMs: 14000 });
        cancelRef.current = cancel;
        promise.then((transcript) => {
          if (!mountedRef.current || !transcript) return;
          const dec = classifyYesNo(transcript);
          if (dec === 'yes') {
            onMeasureNow();
          } else if (dec === 'no') {
            onDismiss();
          }
        });
      }

      // After 15 seconds without interaction, offer 30 min snooze
      stage1Timer = setTimeout(async () => {
        if (!mountedRef.current) return;
        cancelRef.current?.();
        setStage('snooze_offer');
        await speakText(
          'Kein Problem. Soll ich dich in 30 Minuten noch einmal daran erinnern?',
          voiceEnabled
        );
        if (!mountedRef.current) return;

        if (isSpeechRecognitionSupported()) {
          const { promise, cancel } = listenOnce({ timeoutMs: 10000 });
          cancelRef.current = cancel;
          promise.then((transcript) => {
            if (!mountedRef.current || !transcript) return;
            const dec = classifyYesNo(transcript);
            if (dec === 'yes') {
              onSnooze30();
            } else if (dec === 'no') {
              onDismiss();
            }
          });
        }

        // Silent dismiss if still no reaction
        stage2Timer = setTimeout(() => {
          if (mountedRef.current) onDismiss();
        }, 12000);
      }, 15000);
    };

    runSequence();

    return () => {
      mountedRef.current = false;
      if (stage1Timer) clearTimeout(stage1Timer);
      if (stage2Timer) clearTimeout(stage2Timer);
      cancelRef.current?.();
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl p-6 border-4 border-amber-500 shadow-2xl space-y-5 text-center">
        <div className="w-16 h-16 mx-auto rounded-full bg-amber-100 text-amber-800 flex items-center justify-center">
          <Bell className="w-9 h-9" />
        </div>

        {stage === 'initial' ? (
          <>
            <h2 className="text-[24px] font-black text-[#111827]">
              Zeit zum Nachmessen
            </h2>
            <p className="text-[19px] font-semibold text-slate-700">
              Hallo, sollen wir jetzt noch einmal messen?
            </p>
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.();
                  stopSpeaking();
                  onMeasureNow();
                }}
                className="w-full py-4 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white font-black text-[20px] flex items-center justify-center gap-2 shadow-md"
              >
                <Check className="w-6 h-6" />
                Ja, jetzt messen
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.();
                  stopSpeaking();
                  onSnooze30();
                }}
                className="w-full py-3.5 rounded-2xl bg-amber-100 border-2 border-amber-500 text-amber-950 font-extrabold text-lg flex items-center justify-center gap-2"
              >
                <Clock className="w-5 h-5" />
                In 30 Min. erinnern
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.();
                  stopSpeaking();
                  onDismiss();
                }}
                className="w-full py-3 rounded-2xl bg-slate-100 border border-slate-300 text-slate-800 font-bold text-base flex items-center justify-center gap-2"
              >
                <X className="w-5 h-5" />
                Heute nicht mehr
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 className="text-[24px] font-black text-[#111827]">
              Später erinnern?
            </h2>
            <p className="text-[19px] font-semibold text-slate-700">
              Kein Problem. Soll ich dich in 30 Minuten noch einmal daran erinnern?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.();
                  stopSpeaking();
                  onSnooze30();
                }}
                className="py-4 rounded-2xl bg-emerald-700 text-white font-black text-xl"
              >
                Ja, 30 Min.
              </button>
              <button
                type="button"
                onClick={() => {
                  cancelRef.current?.();
                  stopSpeaking();
                  onDismiss();
                }}
                className="py-4 rounded-2xl bg-slate-200 text-[#111827] font-black text-xl"
              >
                Nein
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
