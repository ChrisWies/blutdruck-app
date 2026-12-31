import { Medication } from '../types';

export interface ParsedVoiceCommand {
  kind: 'reading' | 'medication' | 'unknown';
  systolic?: number;
  diastolic?: number;
  pulse?: number;
  medication?: Medication;
  amount?: number;
  unitLabel?: string;
}

const YES_WORDS = ['ja', 'stimmt', 'genau', 'richtig', 'okay', 'ok', 'jawohl', 'passt', 'speichern'];
const NO_WORDS = ['nein', 'falsch', 'nochmal', 'noch mal', 'nicht', 'abbrechen', 'korrigieren'];

export function classifyYesNo(transcript: string): 'yes' | 'no' | 'unknown' {
  const normalized = transcript.toLowerCase().trim();
  if (NO_WORDS.some((w) => normalized.includes(w))) return 'no';
  if (YES_WORDS.some((w) => normalized.includes(w))) return 'yes';
  return 'unknown';
}

export function formatTabletLabel(amount: number): string {
  if (amount === 0.5) return '½ Tablette';
  if (amount === 1) return '1 Tablette';
  if (amount === 1.5) return '1 ½ Tabletten';
  return `${amount} Tabletten`;
}

export function formatAerosolLabel(amount: number): string {
  return amount === 1 ? '1 Hub' : `${amount} Hübe`;
}

export function parseVoiceInput(
  transcript: string,
  medications: Medication[]
): ParsedVoiceCommand {
  const text = transcript
    .toLowerCase()
    .replace(/,/g, '.')
    .replace(/einhalb/g, '0.5')
    .replace(/eineinhalb|anderthalb/g, '1.5')
    .replace(/halbe|halb/g, '0.5')
    .replace(/eins\b/g, '1')
    .replace(/eine\b|einen\b/g, '1')
    .replace(/zwei\b/g, '2')
    .replace(/drei\b/g, '3');

  // Check if medication keywords appear
  const isMedPhrase =
    text.includes('tablette') ||
    text.includes('pille') ||
    text.includes('hub') ||
    text.includes('hübe') ||
    text.includes('spray') ||
    text.includes('aerosol') ||
    text.includes('asthma') ||
    text.includes('morgen') ||
    text.includes('abend');

  if (isMedPhrase) {
    const isAerosol =
      text.includes('hub') ||
      text.includes('hübe') ||
      text.includes('spray') ||
      text.includes('aerosol') ||
      text.includes('asthma');

    let matchedMed = medications.find((m) =>
      text.includes(m.name.toLowerCase())
    );
    if (!matchedMed) {
      if (isAerosol) {
        matchedMed = medications.find((m) => m.form === 'aerosol') || medications[0];
      } else if (text.includes('abend')) {
        matchedMed =
          medications.find((m) => m.name.toLowerCase().includes('abend')) ||
          medications.find((m) => m.form === 'tablet') ||
          medications[0];
      } else {
        matchedMed =
          medications.find((m) => m.form === 'tablet') || medications[0];
      }
    }

    const numMatch = text.match(/(\d+(?:\.\d+)?)/);
    let amount = numMatch ? parseFloat(numMatch[1]) : 1;

    if (matchedMed.form === 'aerosol') {
      amount = Math.min(3, Math.max(1, Math.round(amount)));
      return {
        kind: 'medication',
        medication: matchedMed,
        amount,
        unitLabel: formatAerosolLabel(amount),
      };
    } else {
      const allowed = [0.5, 1, 1.5, 2];
      const closest = allowed.reduce((prev, curr) =>
        Math.abs(curr - amount) < Math.abs(prev - amount) ? curr : prev
      );
      return {
        kind: 'medication',
        medication: matchedMed,
        amount: closest,
        unitLabel: formatTabletLabel(closest),
      };
    }
  }

  // Extract 2 or 3 numbers for blood pressure: "140 zu 85 Puls 70" or "125 80 65"
  const numbers = (text.match(/\d{2,3}/g) || []).map((n) => parseInt(n, 10));
  if (numbers.length >= 2) {
    const systolic = numbers[0];
    const diastolic = numbers[1];
    const pulse = numbers.length >= 3 ? numbers[2] : 70;
    if (
      systolic >= 60 &&
      systolic <= 260 &&
      diastolic >= 35 &&
      diastolic <= 160 &&
      pulse >= 30 &&
      pulse <= 220
    ) {
      return {
        kind: 'reading',
        systolic,
        diastolic,
        pulse,
      };
    }
  }

  return { kind: 'unknown' };
}
