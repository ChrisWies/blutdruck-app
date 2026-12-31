import React, { useMemo, useState } from 'react';
import { FileDown, Share2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import { AppData } from '../types';

interface ArztBerichtTabProps {
  data: AppData;
}

type PeriodMode = '7' | '30' | 'custom';

export const ArztBerichtTab: React.FC<ArztBerichtTabProps> = ({ data }) => {
  const [period, setPeriod] = useState<PeriodMode>('7');
  const todayIso = new Date().toISOString().slice(0, 10);
  const weekAgoIso = new Date(Date.now() - 7 * 86400000).toISOString().slice(0, 10);
  const [customStart, setCustomStart] = useState(weekAgoIso);
  const [customEnd, setCustomEnd] = useState(todayIso);
  const [shareStatus, setShareStatus] = useState('');

  const { startMs, endMs, rangeLabel } = useMemo(() => {
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    if (period === 'custom') {
      const s = new Date(customStart + 'T00:00:00');
      const e = new Date(customEnd + 'T23:59:59');
      return {
        startMs: s.getTime(),
        endMs: e.getTime(),
        rangeLabel: `${new Date(customStart).toLocaleDateString('de-DE')} – ${new Date(
          customEnd
        ).toLocaleDateString('de-DE')}`,
      };
    }

    const days = period === '7' ? 7 : 30;
    const start = new Date();
    start.setDate(start.getDate() - days);
    start.setHours(0, 0, 0, 0);
    return {
      startMs: start.getTime(),
      endMs: end.getTime(),
      rangeLabel: `Letzte ${days} Tage`,
    };
  }, [period, customStart, customEnd]);

  const summary = useMemo(() => {
    const readings = data.readings.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return t >= startMs && t <= endMs;
    });

    const morning = readings.filter((r) => new Date(r.timestamp).getHours() < 14);
    const evening = readings.filter((r) => new Date(r.timestamp).getHours() >= 14);

    const calcAvg = (list: typeof readings) => {
      if (list.length === 0) return null;
      return {
        sys: Math.round(list.reduce((s, r) => s + r.systolic, 0) / list.length),
        dia: Math.round(list.reduce((s, r) => s + r.diastolic, 0) / list.length),
        pul: Math.round(list.reduce((s, r) => s + r.pulse, 0) / list.length),
        count: list.length,
      };
    };

    const logs = data.medicationLogs.filter((m) => {
      const t = new Date(m.timestamp).getTime();
      return t >= startMs && t <= endMs;
    });

    const medMap = new Map<
      string,
      { name: string; form: 'tablet' | 'aerosol'; whole: number; half: number; puffs: number }
    >();

    for (const l of logs) {
      const curr = medMap.get(l.medicationName) || {
        name: l.medicationName,
        form: l.form,
        whole: 0,
        half: 0,
        puffs: 0,
      };
      if (l.form === 'aerosol') {
        curr.puffs += l.amount;
      } else {
        const wholePart = Math.floor(l.amount);
        const hasHalf = l.amount % 1 >= 0.5 ? 1 : 0;
        curr.whole += wholePart;
        curr.half += hasHalf;
      }
      medMap.set(l.medicationName, curr);
    }

    const notes = data.symptomNotes.filter((n) => {
      const t = new Date(n.timestamp).getTime();
      return t >= startMs && t <= endMs;
    });

    return {
      readings,
      morningAvg: calcAvg(morning),
      eveningAvg: calcAvg(evening),
      medications: Array.from(medMap.values()),
      notes,
    };
  }, [data, startMs, endMs]);

  const handleGeneratePdf = async () => {
    setShareStatus('');
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    let y = 18;

    doc.setFontSize(20);
    doc.text('Blutdruck- & Medikamenten-Bericht', 15, y);
    y += 9;

    doc.setFontSize(12);
    doc.text(`Zeitraum: ${rangeLabel}   |   Erstellt am: ${new Date().toLocaleDateString('de-DE')}`, 15, y);
    y += 10;

    doc.setFontSize(14);
    doc.text('Durchschnittswerte', 15, y);
    y += 7;
    doc.setFontSize(12);
    doc.text(
      `Morgens (vor 14 Uhr): ${
        summary.morningAvg
          ? `${summary.morningAvg.sys} / ${summary.morningAvg.dia} mmHg, Puls ${summary.morningAvg.pul} (${summary.morningAvg.count} Messungen)`
          : 'Keine Messungen'
      }`,
      15,
      y
    );
    y += 6;
    doc.text(
      `Abends (ab 14 Uhr):  ${
        summary.eveningAvg
          ? `${summary.eveningAvg.sys} / ${summary.eveningAvg.dia} mmHg, Puls ${summary.eveningAvg.pul} (${summary.eveningAvg.count} Messungen)`
          : 'Keine Messungen'
      }`,
      15,
      y
    );
    y += 11;

    doc.setFontSize(14);
    doc.text('Medikamente (Summe im Zeitraum)', 15, y);
    y += 7;
    doc.setFontSize(12);
    if (summary.medications.length === 0) {
      doc.text('Keine Medikamenten-Einträge im Zeitraum.', 15, y);
      y += 7;
    } else {
      for (const m of summary.medications) {
        const desc =
          m.form === 'aerosol'
            ? `${m.puffs} Hübe gesamt`
            : `${m.whole} ganze, ${m.half} halbe Tabletten`;
        doc.text(`- ${m.name}: ${desc}`, 15, y);
        y += 6;
      }
    }
    y += 5;

    doc.setFontSize(14);
    doc.text('Befinden & Symptom-Notizen', 15, y);
    y += 7;
    doc.setFontSize(11);
    if (summary.notes.length === 0) {
      doc.text('Keine besonderen Notizen im Zeitraum.', 15, y);
      y += 7;
    } else {
      for (const n of summary.notes.slice(0, 12)) {
        const dt = new Date(n.timestamp).toLocaleString('de-DE', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        });
        const lines = doc.splitTextToSize(`${dt}: ${n.text}`, 180);
        doc.text(lines, 15, y);
        y += lines.length * 5.5 + 2;
        if (y > 270) {
          doc.addPage();
          y = 18;
        }
      }
    }

    const fileName = `arzt-bericht-${new Date().toISOString().slice(0, 10)}.pdf`;
    const blob = doc.output('blob');
    const file = new File([blob], fileName, { type: 'application/pdf' });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          title: 'Blutdruck Arzt-Bericht',
          text: `Blutdruck- & Medikamenten-Bericht (${rangeLabel})`,
          files: [file],
        });
        setShareStatus('Bericht wurde geteilt!');
        return;
      } catch {
        // User cancelled or share failed -> fallback to download
      }
    }

    doc.save(fileName);
    setShareStatus('PDF-Bericht wurde heruntergeladen.');
  };

  return (
    <div className="space-y-4">
      <h2 className="text-[22px] font-extrabold text-[#111827]">
        Bericht für den Arzt
      </h2>

      {/* Zeitraum Auswahl */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setPeriod('7')}
          className={`py-3.5 rounded-2xl font-extrabold text-base border-2 ${
            period === '7'
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-white text-[#111827] border-slate-300'
          }`}
        >
          7 Tage
        </button>
        <button
          type="button"
          onClick={() => setPeriod('30')}
          className={`py-3.5 rounded-2xl font-extrabold text-base border-2 ${
            period === '30'
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-white text-[#111827] border-slate-300'
          }`}
        >
          30 Tage
        </button>
        <button
          type="button"
          onClick={() => setPeriod('custom')}
          className={`py-3.5 rounded-2xl font-extrabold text-base border-2 ${
            period === 'custom'
              ? 'bg-blue-700 text-white border-blue-700'
              : 'bg-white text-[#111827] border-slate-300'
          }`}
        >
          Eigener
        </button>
      </div>

      {period === 'custom' && (
        <div className="grid grid-cols-2 gap-3 bg-white border-2 border-slate-300 rounded-2xl p-3">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Von</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 text-base"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Bis</label>
            <input
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="w-full p-2 rounded-xl border border-slate-300 text-base"
            />
          </div>
        </div>
      )}

      {/* Vorschau-Karte */}
      <div className="bg-white border-2 border-slate-300 rounded-3xl p-4 space-y-4 shadow-sm">
        <div className="text-base font-extrabold text-slate-700 border-b border-slate-200 pb-2">
          Vorschau: {rangeLabel} ({summary.readings.length} Messungen)
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[#FAF9F6] p-3.5 rounded-2xl border border-slate-200">
            <div className="text-sm font-bold text-slate-600">☀️ Morgens Ø</div>
            {summary.morningAvg ? (
              <>
                <div className="text-[26px] font-black text-[#111827] tabular-nums">
                  {summary.morningAvg.sys} / {summary.morningAvg.dia}
                </div>
                <div className="text-base font-bold text-rose-700">
                  Puls {summary.morningAvg.pul}
                </div>
              </>
            ) : (
              <div className="text-base font-bold text-slate-400 pt-1">–</div>
            )}
          </div>

          <div className="bg-[#FAF9F6] p-3.5 rounded-2xl border border-slate-200">
            <div className="text-sm font-bold text-slate-600">🌙 Abends Ø</div>
            {summary.eveningAvg ? (
              <>
                <div className="text-[26px] font-black text-[#111827] tabular-nums">
                  {summary.eveningAvg.sys} / {summary.eveningAvg.dia}
                </div>
                <div className="text-base font-bold text-rose-700">
                  Puls {summary.eveningAvg.pul}
                </div>
              </>
            ) : (
              <div className="text-base font-bold text-slate-400 pt-1">–</div>
            )}
          </div>
        </div>

        <div className="bg-indigo-50 p-3.5 rounded-2xl border border-indigo-200 space-y-1.5">
          <div className="text-base font-extrabold text-indigo-950">
            Eingenommene Medikamente:
          </div>
          {summary.medications.length === 0 ? (
            <div className="text-base text-slate-600">Keine Einträge</div>
          ) : (
            summary.medications.map((m) => (
              <div key={m.name} className="text-base font-bold text-[#111827]">
                • {m.name}:{' '}
                {m.form === 'aerosol'
                  ? `${m.puffs} Hübe`
                  : `${m.whole}× ganze, ${m.half}× ½ Tablette`}
              </div>
            ))
          )}
        </div>

        <div className="bg-amber-50 p-3.5 rounded-2xl border border-amber-200 space-y-1.5">
          <div className="text-base font-extrabold text-amber-950">
            Symptom-Notizen ({summary.notes.length}):
          </div>
          {summary.notes.length === 0 ? (
            <div className="text-base text-slate-600">Keine Notizen</div>
          ) : (
            summary.notes.slice(0, 5).map((n) => (
              <div key={n.id} className="text-base text-[#111827]">
                •{' '}
                {new Date(n.timestamp).toLocaleDateString('de-DE', {
                  day: '2-digit',
                  month: '2-digit',
                })}
                : „{n.text}“
              </div>
            ))
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={handleGeneratePdf}
        className="w-full py-4 px-5 rounded-3xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[20px] shadow-lg flex items-center justify-center gap-3"
      >
        <Share2 className="w-6 h-6" />
        <FileDown className="w-6 h-6" />
        PDF-Bericht erstellen &amp; teilen
      </button>

      {shareStatus && (
        <div className="p-3 rounded-2xl bg-emerald-100 border border-emerald-400 text-emerald-950 font-bold text-center">
          {shareStatus}
        </div>
      )}
    </div>
  );
};
