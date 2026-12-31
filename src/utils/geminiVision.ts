export interface VisionReadingResult {
  systolic: number;
  diastolic: number;
  pulse: number;
}

export async function analyzeBloodPressurePhoto(
  file: File,
  apiKey: string
): Promise<VisionReadingResult> {
  if (!apiKey.trim()) {
    throw new Error(
      'Bitte zuerst in den Einstellungen (Zahnrad oben rechts) einen kostenlosen Gemini API-Key hinterlegen.'
    );
  }

  const base64 = await fileToBase64(file);
  const mimeType = file.type || 'image/jpeg';

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const prompt =
    'Lies von diesem Foto des LCD-Displays eines Blutdruckmessgeräts die drei Zahlen ab: Systole (oberer Wert), Diastole (unterer Wert) und Puls. Antworte ausschließlich mit einem JSON-Objekt im Format {"systolic": 135, "diastolic": 85, "pulse": 72}. Falls ein Wert nicht sicher lesbar ist, gib {"error": "unlesbar"} zurück.';

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(
      `Foto-Erkennung fehlgeschlagen (Status ${response.status}). Bitte API-Key prüfen oder Werte eintippen.`
    );
  }

  const json = await response.json();
  const rawText: string =
    json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const cleaned = rawText.replace(/```json|```/g, '').trim();
  const parsed = JSON.parse(cleaned);

  if (
    parsed.error ||
    typeof parsed.systolic !== 'number' ||
    typeof parsed.diastolic !== 'number'
  ) {
    throw new Error(
      'Die Zahlen auf dem Display waren leider nicht klar erkennbar. Bitte näher herangehen oder eintippen.'
    );
  }

  return {
    systolic: Math.round(parsed.systolic),
    diastolic: Math.round(parsed.diastolic),
    pulse: typeof parsed.pulse === 'number' ? Math.round(parsed.pulse) : 70,
  };
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden.'));
    reader.readAsDataURL(file);
  });
}
