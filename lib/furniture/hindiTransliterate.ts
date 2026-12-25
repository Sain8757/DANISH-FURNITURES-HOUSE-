const OFFLINE_HINDI_MAP: Record<string, string> = {
  palang: "पलंग",
  kurshi: "कुर्सी",
  kursi: "कुर्सी",
  table: "टेबल",
  dining: "डाइनिंग",
  dressing: "ड्रेसिंग",
  ayna: "आईना",
  aina: "आईना",
  alna: "अलना",
  gadda: "गद्दा",
  mitcase: "मिटकेस",
  sofa: "सोफा",
  fridge: "फ्रिज",
  washing: "वाशिंग",
  machine: "मशीन",
  almirah: "अलमीरा",
  almira: "अलमीरा",
  steel: "स्टील",
  wooden: "वुडन",
  lakdi: "लकड़ी",
  sisam: "सीसम",
  sheesham: "शीशम",
  sagwan: "सागवान",
  sagman: "सागवान",
  sakhua: "सखुआ",
  mahogani: "महोगनी",
  plywood: "प्लाइवुड",
  plastic: "प्लास्टिक",
  print: "प्रिंट",
  wala: "वाला",
  wali: "वाली",
  box: "बॉक्स",
  set: "सेट",
  chair: "चेयर",
  bed: "बेड",
  cooler: "कूलर",
  fan: "पंख़ा",
  tv: "टीवी",
  double: "डबल",
  single: "सिंगल",
  door: "डोर",
  mirror: "मिरर",
  glass: "ग्लास",
  chhota: "छोटा",
  bada: "बड़ा",
  star: "स्टार",
};

export async function transliterateWordToHindi(word: string): Promise<string> {
  const clean = word.trim();
  if (!clean || !/^[a-zA-Z]+$/.test(clean)) return word;

  const lower = clean.toLowerCase();
  if (OFFLINE_HINDI_MAP[lower]) {
    return OFFLINE_HINDI_MAP[lower];
  }

  try {
    const url = `https://inputtools.google.com/request?text=${encodeURIComponent(
      clean
    )}&itc=hi-t-i0-und&num=1&cp=0&cs=1&ie=utf-8&oe=utf-8`;
    const res = await fetch(url);
    if (!res.ok) return word;
    const data = (await res.json()) as [string, [[string, string[]]]];
    if (data[0] === "SUCCESS" && data[1]?.[0]?.[1]?.[0]) {
      return data[1][0][1][0];
    }
  } catch {
    // Offline fallback
  }

  return word;
}
