import React, { useMemo, useState } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceArea,
  ResponsiveContainer,
  LabelList,
} from 'recharts';
import { Pencil, Trash2 } from 'lucide-react';
import {
  AppData,
  BloodPressureEntry,
  MedicationLog,
  SymptomNote,
} from '../types';
import { NumpadModal } from './NumpadModal';

interface VerlaufTabProps {
  data: AppData;
  onUpdateReading: (id: string, sys: number, dia: number, pulse: number) => void;
  onDeleteReading: (id: string) => void;
  onDeleteMedLog: (id: string) => void;
  onDeleteSymptomNote: (id: string) => void;
}

type RangeMode = 'tag' | 'woche' | 'monat';

interface ChartPoint {
  label: string;
  bpRange: [number, number];
  systolic: number;
  diastolic: number;
  pulse: number;
  medBadge: string;
}

export const VerlaufTab: React.FC<VerlaufTabProps> = ({
  data,
  onUpdateReading,
  onDeleteReading,
  onDeleteMedLog,
  onDeleteSymptomNote,
}) => {
  const [rangeMode, setRangeMode] = useState<RangeMode>('tag');
  const [editingReading, setEditingReading] = useState<BloodPressureEntry | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    kind: 'reading' | 'med' | 'note';
    id: string;
    label: string;
  } | null>(null);

  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);

  const chartData: ChartPoint[] = useMemo(() => {
    if (rangeMode === 'tag') {
      const todayReadings = data.readings
        .filter((r) => r.timestamp.slice(0, 10) === todayStr)
        .slice()
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

      const todayMeds = data.medicationLogs.filter(
        (m) => m.timestamp.slice(0, 10) === todayStr
      );

      return todayReadings.map((r) => {
        const rTime = new Date(r.timestamp).getTime();
        const nearbyMeds = todayMeds.filter(
          (m) => Math.abs(new Date(m.timestamp).getTime() - rTime) <= 90 * 60 * 1000
        );
        const hasTablet = nearbyMeds.some((m) => m.form === 'tablet');
        const hasAerosol = nearbyMeds.some((m) => m.form === 'aerosol');
        const medBadge = `${hasTablet ? '💊' : ''}${hasAerosol ? '💨' : ''}`;

        return {
          label: new Date(r.timestamp).toLocaleTimeString('de-DE', {
            hour: '2-digit',
            minute: '2-digit',
          }),
          bpRange: [r.diastolic, r.systolic],
          systolic: r.systolic,
          diastolic: r.diastolic,
          pulse: r.pulse,
          medBadge,
        };
      });
    }

    const daysCount = rangeMode === 'woche' ? 7 : 30;
    const points: ChartPoint[] = [];
    for (let i = daysCount - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dayKey = d.toISOString().slice(0, 10);
      const dayReadings = data.readings.filter((r) => r.timestamp.slice(0, 10) === dayKey);
      if (dayReadings.length === 0) continue;

      const avgSys = Math.round(
        dayReadings.reduce((s, r) => s + r.systolic, 0) / dayReadings.length
      );
      const avgDia = Math.round(
        dayReadings.reduce((s, r) => s + r.diastolic, 0) / dayReadings.length
      );
      const avgPul = Math.round(
        dayReadings.reduce((s, r) => s + r.pulse, 0) / dayReadings.length
      );

      const dayMeds = data.medicationLogs.filter((m) => m.timestamp.slice(0, 10) === dayKey);
      const hasTablet = dayMeds.some((m) => m.form === 'tablet');
      const hasAerosol = dayMeds.some((m) => m.form === 'aerosol');

      points.push({
        label: d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit' }),
        bpRange: [avgDia, avgSys],
        systolic: avgSys,
        diastolic: avgDia,
        pulse: avgPul,
        medBadge: `${hasTablet ? '💊' : ''}${hasAerosol ? '💨' : ''}`,
      });
    }
    return points;
  }, [data.readings, data.medicationLogs, rangeMode, todayStr]);

  type TimelineItem =
    | { kind: 'reading'; timestamp: string; item: BloodPressureEntry }
    | { kind: 'med'; timestamp: string; item: MedicationLog }
    | { kind: 'note'; timestamp: string; item: SymptomNote };

  const eventsList: TimelineItem[] = useMemo(() => {
    const cutoff = new Date();
    if (rangeMode === 'tag') {
      cutoff.setHours(0, 0, 0, 0);
    } else {
      cutoff.setDate(cutoff.getDate() - (rangeMode === 'woche' ? 7 : 30));
    }
    const cutoffMs = cutoff.getTime();

    const items: TimelineItem[] = [];

    for (const r of data.readings) {
      const t = new Date(r.timestamp).getTime();
      if (t < cutoffMs) continue;
      const isAbnormal =
        r.systolic >= 140 || r.diastolic >= 90 || r.systolic < 100 || r.diastolic < 60;
      if (rangeMode === 'tag' || isAbnormal || r.mood === 'unwohl') {
        items.push({ kind: 'reading', timestamp: r.timestamp, item: r });
      }
    }

    if (rangeMode === 'tag') {
      for (const m of data.medicationLogs) {
        if (new Date(m.timestamp).getTime() >= cutoffMs) {
          items.push({ kind: 'med', timestamp: m.timestamp, item: m });
        }
      }
    }

    for (const n of data.symptomNotes) {
      if (new Date(n.timestamp).getTime() >= cutoffMs) {
        items.push({ kind: 'note', timestamp: n.timestamp, item: n });
      }
    }

    return items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [data.readings, data.medicationLogs, data.symptomNotes, rangeMode]);

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString('de-DE', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  return (
    <div className="space-y-4">
      {/* 3 große Umschalt-Tabs */}
      <div className="grid grid-cols-3 gap-2 bg-slate-200 p-1.5 rounded-2xl">
        {(['tag', 'woche', 'monat'] as RangeMode[]).map((mode) => (
          <button
            key={mode}
            type="button"
            onClick={() => setRangeMode(mode)}
            className={`py-3 rounded-xl font-extrabold text-lg capitalize transition ${
              rangeMode === mode
                ? 'bg-white text-[#111827] shadow-sm'
                : 'text-slate-700'
            }`}
          >
            {mode === 'tag' ? 'Tag' : mode === 'woche' ? 'Woche' : 'Monat'}
          </button>
        ))}
      </div>

      {/* Diagramm */}
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 space-y-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[20px] font-extrabold text-[#111827]">
            Blutdruck &amp; Puls
          </h2>
          <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-950 text-xs font-extrabold">
            Zielbereich: 120–135 / 70–85
          </span>
        </div>

        {chartData.length === 0 ? (
          <div className="py-12 text-center text-slate-600 font-bold text-lg">
            Für diesen Zeitraum gibt es noch keine Messungen.
          </div>
        ) : (
          <div className="w-full h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartData}
                margin={{ top: 24, right: 10, left: -16, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#111827' }} />
                <YAxis domain={[45, 200]} tick={{ fontSize: 12, fill: '#111827' }} />
                <Tooltip
                  formatter={(value: unknown, name: string) => {
                    if (name === 'bpRange' && Array.isArray(value)) {
                      return [`${value[1]} / ${value[0]} mmHg`, 'Blutdruck'];
                    }
                    return [`${value}`, 'Puls'];
                  }}
                />
                <ReferenceArea y1={70} y2={85} fill="#DCFCE7" fillOpacity={0.75} />
                <ReferenceArea y1={120} y2={135} fill="#BBF7D0" fillOpacity={0.55} />
                <Bar dataKey="bpRange" fill="#2563EB" radius={[6, 6, 6, 6]} barSize={22}>
                  <LabelList dataKey="medBadge" position="top" fontSize={14} />
                </Bar>
                <Line
                  type="monotone"
                  dataKey="pulse"
                  stroke="#E11D48"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: '#E11D48' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Ereignisse & Notizen */}
      <div className="space-y-3">
        <h2 className="text-[20px] font-extrabold text-[#111827]">
          Ereignisse &amp; Notizen
        </h2>

        {eventsList.length === 0 ? (
          <div className="bg-white border-2 border-slate-200 rounded-2xl p-5 text-center text-slate-600 font-bold text-lg">
            Keine Einträge oder Auffälligkeiten in diesem Zeitraum.
          </div>
        ) : (
          eventsList.map((entry) => {
            if (entry.kind === 'reading') {
              const r = entry.item;
              const isHigh = r.systolic >= 140 || r.diastolic >= 90;
              return (
                <div
                  key={r.id}
                  className={`bg-white border-2 rounded-2xl p-4 space-y-2.5 ${
                    isHigh ? 'border-rose-400' : 'border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-base font-bold text-slate-600">
                      {formatDateTime(r.timestamp)} Uhr ·{' '}
                      {r.state === 'rest' ? 'Ruhe' : 'Bewegung'}
                    </div>
                    <span className="text-2xl">
                      {r.mood === 'unwohl' ? '😟' : r.mood === 'geht_so' ? '😐' : '😊'}
                    </span>
                  </div>
                  <div className="text-[24px] font-black text-[#111827] tabular-nums">
                    {r.systolic} / {r.diastolic} mmHg ·{' '}
                    <span className="text-rose-700">Puls {r.pulse}</span>
                  </div>
                  <div className="flex gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingReading(r)}
                      className="flex-1 py-2.5 rounded-xl bg-slate-100 border border-slate-300 text-[#111827] font-bold text-base flex items-center justify-center gap-1.5"
                    >
                      <Pencil className="w-4 h-4" /> Ändern
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          kind: 'reading',
                          id: r.id,
                          label: `Messung ${r.systolic}/${r.diastolic}`,
                        })
                      }
                      className="flex-1 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 font-bold text-base flex items-center justify-center gap-1.5"
                    >
                      <Trash2 className="w-4 h-4" /> Löschen
                    </button>
                  </div>
                </div>
              );
            }

            if (entry.kind === 'med') {
              const m = entry.item;
              return (
                <div
                  key={m.id}
                  className="bg-white border-2 border-indigo-200 rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-sm font-bold text-slate-600">
                      {formatDateTime(m.timestamp)} Uhr
                    </div>
                    <div className="text-lg font-extrabold text-indigo-950">
                      {m.form === 'aerosol' ? '💨' : '💊'} {m.unitLabel} {m.medicationName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        kind: 'med',
                        id: m.id,
                        label: `${m.unitLabel} ${m.medicationName}`,
                      })
                    }
                    className="p-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900"
                    aria-label="Löschen"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              );
            }

            const n = entry.item;
            return (
              <div
                key={n.id}
                className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-amber-950">
                    {formatDateTime(n.timestamp)} Uhr · Befindens-Notiz
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setConfirmDelete({
                        kind: 'note',
                        id: n.id,
                        label: 'diese Notiz',
                      })
                    }
                    className="p-2 rounded-xl bg-white border border-rose-300 text-rose-900"
                    aria-label="Löschen"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-lg font-semibold text-[#111827]">„{n.text}“</p>
              </div>
            );
          })
        )}
      </div>

      {/* Numpad zum Ändern einer Messung */}
      {editingReading && (
        <NumpadModal
          initialValues={{
            systolic: editingReading.systolic,
            diastolic: editingReading.diastolic,
            pulse: editingReading.pulse,
          }}
          onComplete={(sys, dia, pul) => {
            onUpdateReading(editingReading.id, sys, dia, pul);
            setEditingReading(null);
          }}
          onCancel={() => setEditingReading(null)}
        />
      )}

      {/* Sicherheitsrückfrage vor Löschen */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/65 z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 border-2 border-rose-600 shadow-2xl space-y-4 text-center">
            <h3 className="text-[22px] font-black text-[#111827]">
              Wirklich löschen?
            </h3>
            <p className="text-lg text-slate-700">
              Möchtest du <strong>{confirmDelete.label}</strong> dauerhaft entfernen?
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="py-3.5 rounded-2xl bg-slate-200 font-extrabold text-lg"
              >
                Abbrechen
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmDelete.kind === 'reading') {
                    onDeleteReading(confirmDelete.id);
                  } else if (confirmDelete.kind === 'med') {
                    onDeleteMedLog(confirmDelete.id);
                  } else {
                    onDeleteSymptomNote(confirmDelete.id);
                  }
                  setConfirmDelete(null);
                }}
                className="py-3.5 rounded-2xl bg-rose-700 text-white font-extrabold text-lg"
              >
                Ja, löschen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
