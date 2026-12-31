import React, { useState } from 'react';
import { Pill, Wind, Plus, CheckCircle2, Trash2 } from 'lucide-react';
import {
  Medication,
  MedicationForm,
  MedicationLog,
  MedicationSchedule,
  PendingConfirmation,
} from '../types';
import { formatAerosolLabel, formatTabletLabel } from '../utils/parser';
import { createId } from '../utils/storage';

interface MedikamenteTabProps {
  medications: Medication[];
  medicationLogs: MedicationLog[];
  onPendingConfirm: (pending: PendingConfirmation) => void;
  onAddMedication: (med: Medication) => void;
  onDeleteMedication: (id: string) => void;
}

export const MedikamenteTab: React.FC<MedikamenteTabProps> = ({
  medications,
  medicationLogs,
  onPendingConfirm,
  onAddMedication,
  onDeleteMedication,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState('');
  const [newForm, setNewForm] = useState<MedicationForm>('tablet');
  const [newSchedule, setNewSchedule] = useState<MedicationSchedule>('fixed');
  const [newTime, setNewTime] = useState('Morgens');

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTakenIds = new Set(
    medicationLogs
      .filter((l) => l.timestamp.slice(0, 10) === todayStr)
      .map((l) => l.medicationId)
  );

  const handleLogClick = (med: Medication, amount: number) => {
    const unitLabel =
      med.form === 'aerosol'
        ? formatAerosolLabel(amount)
        : formatTabletLabel(amount);
    onPendingConfirm({
      type: 'medication',
      medicationId: med.id,
      medicationName: med.name,
      form: med.form,
      amount,
      unitLabel,
      source: 'button',
    });
  };

  const handleCreateMed = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onAddMedication({
      id: createId('med'),
      name: newName.trim(),
      form: newForm,
      schedule: newSchedule,
      defaultTime: newSchedule === 'fixed' ? newTime : 'Bei Bedarf',
    });
    setNewName('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <h2 className="text-[22px] font-extrabold text-[#111827]">
        Meine Medikamente
      </h2>

      {medications.map((med) => {
        const takenToday = todayTakenIds.has(med.id);
        return (
          <div
            key={med.id}
            className={`bg-white border-2 rounded-3xl p-4 space-y-3 shadow-sm ${
              med.form === 'aerosol' ? 'border-sky-400' : 'border-indigo-300'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                    med.form === 'aerosol'
                      ? 'bg-sky-100 text-sky-800'
                      : 'bg-indigo-100 text-indigo-800'
                  }`}
                >
                  {med.form === 'aerosol' ? (
                    <Wind className="w-6 h-6" />
                  ) : (
                    <Pill className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="text-[20px] font-extrabold text-[#111827]">
                    {med.name}
                  </div>
                  <div className="text-sm font-bold text-slate-600">
                    {med.schedule === 'fixed' ? 'Festes Medikament' : 'Bedarfsmedikament'} ·{' '}
                    {med.defaultTime || (med.form === 'aerosol' ? 'Spray' : 'Tablette')}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {takenToday && (
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-900 font-bold text-xs flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Heute ✓
                  </span>
                )}
                {medications.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteMedication(med.id)}
                    className="p-2 rounded-xl text-slate-500 hover:text-rose-700 hover:bg-rose-50"
                    title="Medikament entfernen"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>

            {med.form === 'tablet' ? (
              <div className="grid grid-cols-2 gap-2.5">
                {[0.5, 1, 1.5, 2].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleLogClick(med, amt)}
                    className="py-3.5 px-2 rounded-2xl bg-indigo-50 hover:bg-indigo-100 border-2 border-indigo-600 text-indigo-950 font-extrabold text-[19px]"
                  >
                    {formatTabletLabel(amt)}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {[1, 2, 3].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => handleLogClick(med, amt)}
                    className="py-3.5 px-2 rounded-2xl bg-sky-50 hover:bg-sky-100 border-2 border-sky-600 text-sky-950 font-extrabold text-[19px]"
                  >
                    {formatAerosolLabel(amt)}
                  </button>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {!showAdd ? (
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="w-full py-4 rounded-3xl border-2 border-dashed border-slate-400 bg-white text-[#111827] font-extrabold text-[19px] flex items-center justify-center gap-2"
        >
          <Plus className="w-6 h-6" />
          Neues Medikament hinzufügen
        </button>
      ) : (
        <form
          onSubmit={handleCreateMed}
          className="bg-white border-2 border-slate-700 rounded-3xl p-4 space-y-3 shadow-md"
        >
          <h3 className="text-[20px] font-extrabold text-[#111827]">
            Neues Medikament anlegen
          </h3>
          <input
            type="text"
            required
            placeholder="Name (z. B. Ramipril 5mg)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="w-full p-3 rounded-xl border-2 border-slate-300 text-lg"
          />

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setNewForm('tablet')}
              className={`py-3 rounded-xl border-2 font-extrabold text-base ${
                newForm === 'tablet'
                  ? 'bg-indigo-700 text-white border-indigo-700'
                  : 'bg-slate-50 border-slate-300 text-[#111827]'
              }`}
            >
              💊 Tabletten
            </button>
            <button
              type="button"
              onClick={() => setNewForm('aerosol')}
              className={`py-3 rounded-xl border-2 font-extrabold text-base ${
                newForm === 'aerosol'
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-slate-50 border-slate-300 text-[#111827]'
              }`}
            >
              💨 Aerosol / Spray
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setNewSchedule('fixed')}
              className={`py-3 rounded-xl border-2 font-extrabold text-base ${
                newSchedule === 'fixed'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-50 border-slate-300 text-[#111827]'
              }`}
            >
              Fest (täglich)
            </button>
            <button
              type="button"
              onClick={() => setNewSchedule('as_needed')}
              className={`py-3 rounded-xl border-2 font-extrabold text-base ${
                newSchedule === 'as_needed'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-slate-50 border-slate-300 text-[#111827]'
              }`}
            >
              Bei Bedarf
            </button>
          </div>

          {newSchedule === 'fixed' && (
            <select
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="w-full p-3 rounded-xl border-2 border-slate-300 text-lg bg-white"
            >
              <option value="Morgens">Morgens</option>
              <option value="Mittags">Mittags</option>
              <option value="Abends">Abends</option>
            </select>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="py-3.5 rounded-2xl bg-slate-200 font-extrabold text-lg"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              className="py-3.5 rounded-2xl bg-emerald-700 text-white font-extrabold text-lg"
            >
              Speichern
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
