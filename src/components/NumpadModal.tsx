import React, { useState } from 'react';
import { Delete, Check, X } from 'lucide-react';

interface NumpadModalProps {
  initialValues?: { systolic: number; diastolic: number; pulse: number };
  onComplete: (systolic: number, diastolic: number, pulse: number) => void;
  onCancel: () => void;
}

type FieldKey = 'systolic' | 'diastolic' | 'pulse';

export const NumpadModal: React.FC<NumpadModalProps> = ({
  initialValues,
  onComplete,
  onCancel,
}) => {
  const [activeField, setActiveField] = useState<FieldKey>('systolic');
  const [values, setValues] = useState<{
    systolic: string;
    diastolic: string;
    pulse: string;
  }>({
    systolic: initialValues ? String(initialValues.systolic) : '',
    diastolic: initialValues ? String(initialValues.diastolic) : '',
    pulse: initialValues ? String(initialValues.pulse) : '',
  });
  const [error, setError] = useState<string>('');

  const handleDigit = (digit: string) => {
    setError('');
    const current = values[activeField];
    if (current.length >= 3) return;
    const next = current + digit;
    const updated = { ...values, [activeField]: next };
    setValues(updated);

    // Auto-advance logic:
    // Systolic: if 3 digits (e.g. 135) or starts with 4-9 and 2 digits (e.g. 95) -> advance
    if (activeField === 'systolic') {
      const num = parseInt(next, 10);
      if (next.length === 3 || (next.length === 2 && num >= 40 && next[0] !== '1' && next[0] !== '2')) {
        setActiveField('diastolic');
      }
    } else if (activeField === 'diastolic') {
      const num = parseInt(next, 10);
      if (next.length === 3 || (next.length === 2 && num >= 40 && next[0] !== '1')) {
        setActiveField('pulse');
      }
    }
  };

  const handleBackspace = () => {
    setError('');
    const current = values[activeField];
    if (current.length > 0) {
      setValues({ ...values, [activeField]: current.slice(0, -1) });
    } else if (activeField === 'pulse') {
      setActiveField('diastolic');
    } else if (activeField === 'diastolic') {
      setActiveField('systolic');
    }
  };

  const handleNextOrSubmit = () => {
    if (activeField === 'systolic') {
      if (!values.systolic) {
        setError('Bitte zuerst den oberen Wert eintippen.');
        return;
      }
      setActiveField('diastolic');
      return;
    }
    if (activeField === 'diastolic') {
      if (!values.diastolic) {
        setError('Bitte den unteren Wert eintippen.');
        return;
      }
      setActiveField('pulse');
      return;
    }

    const sys = parseInt(values.systolic, 10);
    const dia = parseInt(values.diastolic, 10);
    const pul = values.pulse ? parseInt(values.pulse, 10) : 70;

    if (isNaN(sys) || sys < 50 || sys > 260) {
      setError('Oberer Wert bitte zwischen 50 und 260.');
      setActiveField('systolic');
      return;
    }
    if (isNaN(dia) || dia < 30 || dia > 160) {
      setError('Unterer Wert bitte zwischen 30 und 160.');
      setActiveField('diastolic');
      return;
    }
    if (isNaN(pul) || pul < 30 || pul > 220) {
      setError('Puls bitte zwischen 30 und 220.');
      setActiveField('pulse');
      return;
    }

    onComplete(sys, dia, pul);
  };

  return (
    <div className="fixed inset-0 bg-black/65 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-md bg-[#FAF9F6] rounded-3xl p-4 sm:p-5 border-2 border-slate-700 shadow-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[22px] font-extrabold text-[#111827]">Werte eintippen</h2>
          <button
            onClick={onCancel}
            className="px-3 py-2 rounded-xl bg-slate-200 text-[#111827] font-bold text-base flex items-center gap-1"
          >
            <X className="w-5 h-5" />
            Abbrechen
          </button>
        </div>

        {/* 3 Fields */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveField('systolic')}
            className={`p-2.5 rounded-2xl border-2 text-center transition ${
              activeField === 'systolic'
                ? 'bg-blue-50 border-blue-700 ring-2 ring-blue-300'
                : 'bg-white border-slate-300'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-700">Oberer (Sys)</div>
            <div className="text-[30px] font-black tabular-nums text-[#111827] leading-tight">
              {values.systolic || '--'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveField('diastolic')}
            className={`p-2.5 rounded-2xl border-2 text-center transition ${
              activeField === 'diastolic'
                ? 'bg-blue-50 border-blue-700 ring-2 ring-blue-300'
                : 'bg-white border-slate-300'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-700">Unterer (Dia)</div>
            <div className="text-[30px] font-black tabular-nums text-[#111827] leading-tight">
              {values.diastolic || '--'}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveField('pulse')}
            className={`p-2.5 rounded-2xl border-2 text-center transition ${
              activeField === 'pulse'
                ? 'bg-rose-50 border-rose-700 ring-2 ring-rose-300'
                : 'bg-white border-slate-300'
            }`}
          >
            <div className="text-xs font-extrabold text-slate-700">Puls</div>
            <div className="text-[30px] font-black tabular-nums text-rose-700 leading-tight">
              {values.pulse || '--'}
            </div>
          </button>
        </div>

        {error && (
          <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-400 text-rose-900 font-bold text-base text-center">
            {error}
          </div>
        )}

        {/* Huge Numpad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="py-4 rounded-2xl bg-white hover:bg-slate-100 active:bg-slate-200 border-2 border-slate-300 text-[28px] font-black text-[#111827] shadow-sm"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBackspace}
            className="py-4 rounded-2xl bg-amber-100 hover:bg-amber-200 border-2 border-amber-400 text-[#111827] font-extrabold text-lg flex items-center justify-center gap-1"
          >
            <Delete className="w-7 h-7" />
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="py-4 rounded-2xl bg-white hover:bg-slate-100 active:bg-slate-200 border-2 border-slate-300 text-[28px] font-black text-[#111827] shadow-sm"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleNextOrSubmit}
            className="py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-lg flex items-center justify-center gap-1 shadow-md"
          >
            <Check className="w-6 h-6" />
            {activeField === 'pulse' ? 'Fertig' : 'Weiter'}
          </button>
        </div>
      </div>
    </div>
  );
};
