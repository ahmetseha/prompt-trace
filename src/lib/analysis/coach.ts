import { analyzePrompt } from './refactor';
import { calculateOptimizationScore } from './optimization';

export type Language = 'auto' | 'tr' | 'en';
const cues: Record<string,string> = {
  düzelt:'fix', duzelt:'fix', gider:'fix', hata:'bug', hatayı:'bug', hatasını:'bug',
  ekle:'add', oluştur:'create', olustur:'create', yaz:'write', güncelle:'update',
  sil:'delete', kaldır:'remove', kur:'install', incele:'review', açıkla:'explain',
  karşılaştır:'compare', planla:'plan', iyileştir:'optimize', geliştir:'improve',
  sadece:'only', yalnızca:'only', koru:'preserve', değiştirme:'do not change',
  kullanmadan:'without', olmalı:'must', çıktı:'output', tablo:'table', liste:'list',
  bunu:'this', şunu:'this', şey:'something', belki:'maybe', nasıl:'how', neden:'why'
};
export function languageOf(text:string) {
  return /[ğışİĞŞ]|(?<!\p{L})(?:bunu|hata|ekle|neden|nasıl|için|bir|yaz|yap|düzelt|duzelt|olustur|sadece|kodu|lütfen|incele|ver|kur)(?!\p{L})/iu.test(text) ? 'tr' : 'en';
}

// Only feed normalized keywords to the English heuristics. Keep the draft intact.
export function scoringText(text:string, lang:Language='auto') {
  if ((lang === 'auto' ? languageOf(text) : lang) === 'en') return text;
  return text.replace(/\p{L}+/gu, word => {
    const key = word.toLocaleLowerCase('tr');
    return Object.hasOwn(cues,key) ? cues[key] : word;
  }).replace(/en fazla/gi,'at most').replace(/en az/gi,'at least');
}

export function quality(text:string) {
  return text.trim() ? calculateOptimizationScore(scoringText(text)).score : 0;
}

export function reviewPrompt(input:string, lang:Language='auto') {
  const text = input.trim();
  const tr = (lang === 'auto' ? languageOf(text) : lang) === 'tr';
  const normalized = scoringText(text, lang);
  const result = analyzePrompt(normalized);
  if (!text) return result;
  const additions:string[] = [];
  const suggestions:string[] = [];
  function add(tip:string, field:string) {
    suggestions.push(tip);
    additions.push(field);
  }
  if (result.scores.specificity.score < 60 && !/context:|bağlam:|target:|hedef:/i.test(text))
    add(tr ? 'İlgili dosyayı veya bileşeni belirt.' : 'Name the file or component involved.',
      tr ? 'Hedef: {{dosya veya bileşen}}' : 'Target: {{file or component}}');
  if (/\b(fix|bug|error|debug)\b/i.test(normalized) && !/expected|beklenen|actual|observed|stack trace/i.test(text))
    add(tr ? 'Hatayı nasıl tekrarlayacağını ve beklenen sonucu yaz.' : 'Give reproduction steps and the expected result.',
      tr ? 'Adımlar: {{adımlar}}\nBeklenen: {{beklenen sonuç}}\nGözlenen: {{hata}}' : 'Steps: {{steps}}\nExpected: {{expected result}}\nObserved: {{error}}');
  else if (result.scores.clarity.score < 60 && !/goal:|amaç:/i.test(text))
    add(tr ? 'Başarı ölçütünü belirt.' : 'Define what a successful result looks like.',
      tr ? 'Amaç: {{başarı ölçütü}}' : 'Goal: {{success criterion}}');
  if (result.scores.constraints.score < 60 && !/constraints:|kısıt:|\b(only|preserve|without|must|do not)\b/i.test(normalized))
    add(tr ? 'Nelerin değişmeden kalması gerektiğini belirt.' : 'Specify what should stay unchanged.',
      tr ? 'Kısıt: {{korunacak davranış}}' : 'Constraints: {{behavior to preserve}}');
  if (!/\b(output|return|json|markdown|csv|table|format|list)\b|çıktı|yanıt/i.test(normalized))
    add(tr ? 'Yanıt biçimini seç.' : 'Choose the response format.',
      tr ? 'Çıktı: {{yanıt biçimi}}' : 'Output: {{response format}}');
  return {...result, suggestions, improvedVersion: additions.length ? [text,'',...additions].join('\n') : null,
    templateVersion: tr ? null : result.templateVersion};
}

export const fieldPattern = /\{\{[^{}\n]{1,80}\}\}|\[(?:file_path|string|n|identifier|placeholder)\]/gi;
export function fillFields(text:string, values:Record<string,string>) {
  return text.replace(fieldPattern, token => values[token]?.trim() || token);
}
