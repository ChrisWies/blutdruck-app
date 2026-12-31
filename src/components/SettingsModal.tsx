import React, { useRef, useState } from 'react';
import { X, Download, Upload, Bell, Key, Phone } from 'lucide-react';
import { AppData, AppSettings } from '../types';
import { exportBackupJson, parseBackupJson } from '../utils/storage';

interface SettingsModalProps {
  data: AppData;
  onSaveSettings: (settings: AppSettings) => void;
  onImportData: (newData: AppData) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  data,
  onSaveSettings,
  onImportData,
  onClose,
}) => {
  const [geminiApiKey, setGeminiApiKey] = useState(data.settings.geminiApiKey);
  const [emergencyName, setEmergencyName] = useState(data.settings.emergencyName);
  const [emergencyPhone, setEmergencyPhone] = useState(data.settings.emergencyPhone);
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = () => {
    onSaveSettings({
      ...data.settings,
      geminiApiKey: geminiApiKey.trim(),
      emergencyName: emergencyName.trim(),
      emergencyPhone: emergencyPhone.trim(),
    });
    setStatusMsg('Einstellungen gespeichert!');
    setTimeout(onClose, 700);
  };

  const handleExport = () => {
    exportBackupJson(data);
    onSaveSettings({
      ...data.settings,
      geminiApiKey: geminiApiKey.trim(),
      emergencyName: emergencyName.trim(),
      emergencyPhone: emergencyPhone.trim(),
      lastBackupAt: new Date().toISOString(),
    });
    setStatusMsg('Backup-Datei wurde heruntergeladen.');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseBackupJson(text);
    if (!parsed) {
      setStatusMsg('Fehler: Diese Datei ist kein gültiges Tagebuch-Backup.');
      return;
    }
    onImportData(parsed);
    setStatusMsg('Backup erfolgreich wiederhergestellt!');
  };

  const requestNotifications = async () => {
    if (!('Notification' in window)) {
      setStatusMsg('Benachrichtigungen werden von diesem Browser nicht unterstützt.');
      return;
    }
    const perm = await Notification.requestPermission();
    setStatusMsg(
      perm === 'granted'
        ? 'Erinnerungen sind jetzt erlaubt!'
        : 'Bitte Benachrichtigungen in den Browser-Einstellungen erlauben.'
    );
  };

  return (
    <div className="fixed inset-0 bg-black/65 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-[#FAF9F6] rounded-3xl p-5 border-2 border-slate-700 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-300 pb-3">
          <h2 className="text-[22px] font-extrabold text-[#111827]">
            Einstellungen &amp; Sicherung
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-200 text-[#111827]"
            aria-label="Schließen"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Notfall-Kontakt */}
        <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 font-extrabold text-lg text-[#111827]">
            <Phone className="w-5 h-5 text-rose-700" />
            Notfall-Kontakt (Angehörige)
          </div>
          <p className="text-sm text-slate-600">
            Erscheint nur als großer Anruf-Button, wenn ein Wert extrem hoch/niedrig ist und „Unwohl“ gewählt wurde.
          </p>
          <input
            type="text"
            placeholder="Name (z. B. Tochter Anna)"
            value={emergencyName}
            onChange={(e) => setEmergencyName(e.target.value)}
            className="w-full p-3 rounded-xl border-2 border-slate-300 text-lg bg-white"
          />
          <input
            type="tel"
            placeholder="Telefonnummer (z. B. 0170 1234567)"
            value={emergencyPhone}
            onChange={(e) => setEmergencyPhone(e.target.value)}
            className="w-full p-3 rounded-xl border-2 border-slate-300 text-lg bg-white"
          />
        </div>

        {/* Gemini API Key für Foto-Erkennung */}
        <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 font-extrabold text-lg text-[#111827]">
            <Key className="w-5 h-5 text-teal-700" />
            Foto-Erkennung (Gemini API-Key)
          </div>
          <p className="text-sm text-slate-600">
            Optional – nur nötig für „Foto machen“ (kostenloser Key aus Google AI Studio). Einsprechen &amp; Eintippen funktionieren immer ohne Key.
          </p>
          <input
            type="password"
            placeholder="AIza..."
            value={geminiApiKey}
            onChange={(e) => setGeminiApiKey(e.target.value)}
            className="w-full p-3 rounded-xl border-2 border-slate-300 text-base bg-white font-mono"
          />
        </div>

        {/* Benachrichtigungen */}
        <button
          type="button"
          onClick={requestNotifications}
          className="w-full py-3.5 px-4 rounded-2xl bg-blue-50 border-2 border-blue-600 text-blue-950 font-extrabold text-lg flex items-center justify-center gap-2"
        >
          <Bell className="w-5 h-5" />
          Erinnerungs-Mitteilungen erlauben
        </button>

        {/* JSON Backup */}
        <div className="bg-white border-2 border-slate-300 rounded-2xl p-4 space-y-3">
          <div className="font-extrabold text-lg text-[#111827]">
            Datensicherung (JSON-Backup)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExport}
              className="py-3 px-4 rounded-xl bg-slate-800 text-white font-bold text-base flex items-center justify-center gap-2"
            >
              <Download className="w-5 h-5" />
              Backup speichern
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-3 px-4 rounded-xl bg-slate-100 border-2 border-slate-400 text-[#111827] font-bold text-base flex items-center justify-center gap-2"
            >
              <Upload className="w-5 h-5" />
              Backup laden
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportFile}
            />
          </div>
        </div>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-400 text-emerald-950 font-bold text-center">
            {statusMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleSave}
          className="w-full py-4 rounded-2xl bg-emerald-700 hover:bg-emerald-800 text-white font-black text-[20px] shadow-md"
        >
          Einstellungen speichern
        </button>
      </div>
    </div>
  );
};
