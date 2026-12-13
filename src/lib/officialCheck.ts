import { normalizePlate } from './plate';
import { t as tr } from './i18n';

/**
 * In-app official checks (Гаранционен фонд, ИА „Автомобилна администрация“).
 * The official page is shown in a WebView; the app only pre-fills the plate. The user solves
 * the CAPTCHA and taps search themselves; the app then reads the result the page displays.
 */
export type OfficialKind = 'insurance' | 'inspection';

export interface OfficialResult {
  kind: OfficialKind;
  found: boolean;
  validFrom?: string;
  expiresAt?: string;
  provider?: string;
  number?: string;
  extra?: string; // e.g. eco group, VIN
  message: string;
}

export const OFFICIAL_URLS: Record<OfficialKind, string> = {
  inspection: 'https://rta.government.bg/services/check-inspection/index.html',
  insurance:
    'https://www.guaranteefund.org/bg/%D0%B8%D0%BD%D1%84%D0%BE%D1%80%D0%BC%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%B5%D0%BD-%D1%86%D0%B5%D0%BD%D1%82%D1%8A%D1%80-%D0%B8-%D1%81%D0%BF%D1%80%D0%B0%D0%B2%D0%BA%D0%B8/%D1%83%D1%81%D0%BB%D1%83%D0%B3%D0%B8/%D0%BF%D1%80%D0%BE%D0%B2%D0%B5%D1%80%D0%BA%D0%B0-%D0%B7%D0%B0-%D0%B2%D0%B0%D0%BB%D0%B8%D0%B4%D0%BD%D0%B0-%D0%B7%D0%B0%D1%81%D1%82%D1%80%D0%B0%D1%85%D0%BE%D0%B2%D0%BA%D0%B0-%D0%B3%D1%80a%D0%B6%D0%B4a%D0%BD%D1%81%D0%BAa-%D0%BE%D1%82%D0%B3%D0%BE%D0%B2%D0%BE%D1%80%D0%BD%D0%BE%D1%81%D1%82-%D0%BD%D0%B0-%D0%B0%D0%B2%D1%82%D0%BE%D0%BC%D0%BE%D0%B1%D0%B8%D0%BB%D0%B8%D1%81%D1%82%D0%B8%D1%82%D0%B5',
};

/**
 * Script injected after every page load. It fills the plate field, scrolls to the form,
 * and reports results back with window.ReactNativeWebView.postMessage.
 */
export function injectedScript(kind: OfficialKind, plate: string) {
  const p = JSON.stringify(normalizePlate(plate));
  // Shared helpers: post to the app, and keep (re)filling a field until it sticks.
  // Pages can wipe a value we set early (e.g. when their data bindings start), so we retry
  // for ~15 s, and stop as soon as the user focuses the field themselves.
  const common = `
    function post(o){ try { window.ReactNativeWebView.postMessage(JSON.stringify(o)); } catch(e){} }
    function keepFilled(find, set, after){
      var tries = 0, touched = false, done = false;
      var timer = setInterval(function(){
        var el = find();
        if (el && !el.__garageWatch) {
          el.__garageWatch = true;
          el.addEventListener('focus', function(){ touched = true; });
          el.addEventListener('keydown', function(){ touched = true; });
        }
        if (el && !touched && el.value !== ${p}) { set(el); }
        if (el && el.value === ${p} && !done) { done = true; if (after) after(el); post({ type: 'filled' }); }
        if (touched || ++tries > 60) clearInterval(timer);
      }, 250);
    }`;

  if (kind === 'inspection') {
    // Knockout page: the result comes back as JSON from checkinsp.php via jQuery.
    return `(function(){
      if (window.__garageInit) return; window.__garageInit = true;
      ${common}
      keepFilled(
        function(){ return document.querySelector('.vehicleRegistrationNumber input'); },
        function(el){
          var vm = window.ko && ko.dataFor(el);
          if (vm && typeof vm.licensePlate === 'function') { vm.licensePlate(${p}); }
          if (el.value !== ${p}) { el.value = ${p}; el.dispatchEvent(new Event('input', { bubbles: true })); }
        },
        function(){
          var cap = document.querySelector('.captchaInput input');
          if (cap) cap.scrollIntoView({ block: 'center' });
        }
      );
      var hook = setInterval(function(){
        if (!window.jQuery) return;
        clearInterval(hook);
        jQuery(document).ajaxComplete(function(e, xhr, settings){
          if (!settings || String(settings.url).indexOf('checkinsp.php') < 0) return;
          var json = xhr.responseJSON;
          if (!json) { try { json = JSON.parse(xhr.responseText); } catch(err) { return; } }
          post({ type: 'inspection', data: json });
        });
      }, 200);
    })(); true;`;
  }

  // Guarantee Fund: a classic form POST that reloads the page with the result in #validgo.
  return `(function(){
    if (window.__garageInit) return; window.__garageInit = true;
    ${common}
    var area = document.getElementById('validgo');
    post({ type: 'insurance-page', text: (area ? area.innerText : document.body.innerText).slice(0, 6000) });
    keepFilled(
      function(){ return document.getElementById('dkn'); },
      function(el){ el.value = ${p}; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); },
      function(){ var alt = document.getElementById('altcha'); if (alt) alt.scrollIntoView({ block: 'center' }); }
    );
  })(); true;`;
}

// ---------- Parsing ----------

const DATE_RE = /(\d{1,2})[./-](\d{1,2})[./-](\d{4})/g;
const toISO = (d: string, m: string, y: string) => `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;

function parseAnyDate(v: unknown): string | undefined {
  if (v == null || v === '') return undefined;
  const s = String(v);
  const bg = s.match(/(\d{1,2})[./-](\d{1,2})[./-](\d{4})/);
  if (bg) return toISO(bg[1], bg[2], bg[3]);
  const iso = s.match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  return undefined;
}

/** Inspection: the JSON returned by checkinsp.php. */
export function parseInspection(json: Record<string, unknown>): OfficialResult {
  if (json.error) {
    const err = String(json.error);
    if (err === 'InspectionNotFoundException') return { kind: 'inspection', found: false, message: tr('No inspection record was found for this plate.') };
    if (err === 'CaptchaMismatchException') return { kind: 'inspection', found: false, message: tr('The security code was wrong — try again.') };
    return { kind: 'inspection', found: false, message: tr('The check returned an error ({err}).', { err }) };
  }
  const expiresAt = parseAnyDate(json.nextInspectionDate);
  const valid = json.isValid === true || json.isValid === 'true' || json.isValid === 1;
  const extra = [json.ecoCategory ? tr('Eco group {g}', { g: String(json.ecoCategory) }) : null, json.rvIdentNum ? `VIN ${json.rvIdentNum}` : null].filter(Boolean).join(' · ');
  if (!expiresAt) return { kind: 'inspection', found: false, message: tr('The result had no inspection date.'), extra };
  return {
    kind: 'inspection',
    found: true,
    expiresAt,
    extra,
    message: valid ? tr('Valid inspection found.') : tr('The inspection has expired.'),
  };
}

/**
 * Insurance: the Guarantee Fund result page is plain HTML, so we read its text.
 * The policy end is the latest date shown; the start is the date right before it.
 */
export function parseInsurance(text: string): OfficialResult | null {
  const t = text.replace(/ /g, ' ');
  const negative = /(няма\s+(валидна|сключена|активна)|не\s+(е|са)\s+(намерен|открит)|не\s+е\s+открита|липсва)/i.test(t);
  const dates = [...t.matchAll(DATE_RE)].map((m) => toISO(m[1], m[2], m[3]));
  // The intro text of the form page contains no dates, so "no dates and not negative" = not a result page.
  if (!dates.length && !negative) return null;
  if (negative && dates.length < 2) return { kind: 'insurance', found: false, message: tr('No valid civil liability insurance was found for this plate.') };

  const sorted = [...new Set(dates)].sort();
  const expiresAt = sorted[sorted.length - 1];
  // Policies run 1, 3, 6 or 12 months; pick the date that matches one of those terms
  // (so the page's "as of" date is not mistaken for the start).
  const end = new Date(expiresAt);
  const validFrom = sorted.slice(0, -1).find((d) => {
    const start = new Date(d);
    return [1, 3, 6, 12].some((m) => {
      const x = new Date(start);
      x.setMonth(x.getMonth() + m);
      return Math.abs(x.getTime() - end.getTime()) <= 2 * 864e5;
    });
  });
  const line = (re: RegExp) => {
    const m = t.match(re);
    return m ? m[1].split(/\s+(?:валидн|от\s+\d|до\s+\d|към\s)/i)[0].trim().replace(/\s+/g, ' ').slice(0, 80) : undefined;
  };
  const provider =
    line(/Застраховател[а-я]*\s*[:\t]\s*([^\n\t]+)/i) ?? line(/((?:ЗАД|ЗД|ЗК|ЗАЕАД)\s*[„"“][^"“”\n]+["“”](?:\s*(?:ЕАД|АД))?)/);
  const number = line(/(?:№|номер)\s+на\s+полица[^:\n]*[:\t ]+([A-ZА-Я0-9/\- ]{5,})/i) ?? line(/полица[^:\n]*[:\t ]+([A-Z0-9/\-]{6,})/i);
  return {
    kind: 'insurance',
    found: true,
    validFrom,
    expiresAt,
    provider,
    number,
    message: negative ? tr('The page says there is no valid policy — check the dates.') : tr('Policy found.'),
  };
}

// ---------- Hand-off to the reminder form ----------

type Listener = (r: OfficialResult) => void;
const listeners = new Set<Listener>();

/** The reminder form subscribes so a result can fill it instead of saving directly. */
export function onOfficialResult(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/** Returns true when an open reminder form took the result. */
export function emitOfficialResult(r: OfficialResult) {
  listeners.forEach((l) => l(r));
  return listeners.size > 0;
}
