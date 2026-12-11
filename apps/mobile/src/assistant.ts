import type { Forecast, ForecastHour, Hazard } from '@alerta/contracts';
import { guides, supplies } from './guides';
import { localTime } from './weather';

export interface Answer {
  text: string;
  action?: 'forecast' | 'alerts' | 'guide';
  hazard?: Hazard;
}

type ParsedHour =
  | { status: 'none' }
  | { status: 'invalid' }
  | { status: 'ok'; hour: number; ambiguous: boolean };

const numberWords: Record<string, number> = {
  una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5,
  seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
};

const hourToken = '(\\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';
const meridiemToken = '(a\\.?\\s*m\\.?|p\\.?\\s*m\\.?|de la madrugada|de la manana|de la tarde|de la noche|del dia)';

function resolveClockValue(rawText: string, minutesText?: string, suffix?: string): ParsedHour {
  const raw = numberWords[rawText] ?? Number(rawText);
  if (minutesText !== undefined && Number(minutesText) > 59) return { status: 'invalid' };
  const mer = suffix?.replace(/\./g, '').replace(/\s+/g, ' ').trim();
  if (mer === 'a m' || mer === 'am' || mer === 'de la madrugada' || mer === 'de la manana') {
    if (raw > 12) return { status: 'invalid' };
    return { status: 'ok', hour: raw === 12 ? 0 : raw, ambiguous: false };
  }
  if (mer === 'p m' || mer === 'pm' || mer === 'de la tarde' || mer === 'del dia') {
    if (raw === 0 || raw > 23) return { status: 'invalid' };
    return { status: 'ok', hour: raw < 12 ? raw + 12 : raw, ambiguous: false };
  }
  if (mer === 'de la noche') {
    if (raw === 0 || raw > 23) return { status: 'invalid' };
    return { status: 'ok', hour: raw === 12 ? 0 : raw < 12 ? raw + 12 : raw, ambiguous: false };
  }
  if (raw > 23) return { status: 'invalid' };
  if (raw === 0 || raw >= 13 || /^0\d$/.test(rawText)) {
    return { status: 'ok', hour: raw, ambiguous: false };
  }
  return { status: 'ok', hour: raw, ambiguous: true };
}

function parseRelativeHours(query: string): number | null {
  const match = query.match(/\b(?:en|dentro de)\s+(una|\d{1,2})\s*h(?:oras?)?\b/);
  if (!match) return null;
  const offset = match[1] === 'una' ? 1 : Number(match[1]);
  return offset >= 1 && offset <= 23 ? offset : null;
}

function parseClockHour(query: string): ParsedHour {
  const cleaned = query
    .replace(/\b(?:proximas?|siguientes?|ultimas?|cada|en|dentro de)\s+(?:una|\d{1,2})\s*h(?:oras?)?\b/g, ' ');
  if (/\b(mediodia|medio dia)\b/.test(cleaned)) return { status: 'ok', hour: 12, ambiguous: false };
  if (/\b(medianoche|media noche)\b/.test(cleaned)) return { status: 'ok', hour: 0, ambiguous: false };

  const colonOrH = cleaned.match(
    new RegExp('(?:^|[^\\da-z])(\\d{1,2})(?::(\\d{2})|\\s*h(\\d{2})?(?![a-z]))(?:\\s*' + meridiemToken + ')?')
  );
  if (colonOrH) return resolveClockValue(colonOrH[1], colonOrH[2] ?? colonOrH[3], colonOrH[4]);

  const withMeridiem = cleaned.match(new RegExp('\\b' + hourToken + '\\s*' + meridiemToken + '(?=$|[^a-z])'));
  if (withMeridiem) return resolveClockValue(withMeridiem[1], undefined, withMeridiem[2]);

  const introduced = cleaned.match(
    new RegExp('\\b(?:(?:a|para|hacia|sobre)\\s+las?|tipo(?:\\s+las?)?)\\s+' + hourToken + '(?:\\s*horas?)?\\b')
  );
  if (introduced) return resolveClockValue(introduced[1]);

  return { status: 'none' };
}

function formatHourAnswer(hour: ForecastHour, zone: string, isTomorrow: boolean, simulation: boolean): Answer {
  const prefix = simulation ? 'Simulación. ' : '';
  const when = (isTomorrow ? 'Mañana a las ' : 'A las ') + localTime(hour.start, zone);
  if (hour.probability === 0) {
    return { text: prefix + when + ' no se prevé lluvia (0 % de probabilidad).', action: 'forecast' };
  }
  const amount = hour.precipitation !== null && hour.precipitation > 0
    ? ', con ' + hour.precipitation.toFixed(1) + ' mm previstos' : '';
  return {
    text: prefix + when + ' hay un ' + hour.probability + ' % de probabilidad de lluvia' + amount + '.',
    action: 'forecast',
  };
}

export function answerQuestion(question: string, forecast: Forecast | null, simulation: boolean, now: number): Answer {
  const query = question.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim();
  if (/(mochila|botiquin|(kit|maleta|bolso) de emergencia)/.test(query)) {
    return { text: 'Prepara tu mochila con estos elementos. ' + supplies.join(', ') + '.', action: 'guide' };
  }
  if (/\b(9-?1-?1|ecu\s*9-?1-?1|numero de emergencia|llamar a emergencias?)\b/.test(query)) {
    return {
      text: 'Ante una emergencia en Ecuador, llama al 9-1-1 desde un lugar seguro. También puedes revisar las guías de prevención.',
      action: 'guide',
    };
  }
  if (/alerta|avisos?|boletin(es)?|inamhi|riesgo|peligro|se (va a )?inundar(a)?|habra inundaci|probabilidad de inundaci|puede inundar|se (va a )?desbordar(a)?|habra crecida/.test(query)) {
    return {
      text: 'Consulta los avisos para el cantón elegido. La probabilidad de lluvia por sí sola no indica si habrá inundaciones.',
      action: 'alerts',
    };
  }
  let hazard: Hazard | undefined;
  if (/socav|hundimiento|grieta|derrumb|deslav|deslizamiento|hueco en la (via|calle)|se hundio/.test(query)) hazard = 'sinkhole';
  else if (/inund|desbord|crecida|aluvion|quebrada|anegad|rio crecido|agua estancada|se llena la calle/.test(query)) hazard = 'flood';
  else if (/preven|proteger|que (hago|hacer)|prepar|cuidado/.test(query)) hazard = 'rain';
  if (hazard) return { text: guides[hazard].steps[1], action: 'guide', hazard };

  if (!/llov|lluev|lluv|aguacero|garu|llovizn|tormenta|chubasco|palo de agua|caer?a? agua|paraguas|poncho de aguas?|clima|pronostico|tiempo|precipita/.test(query)) {
    return {
      text: 'Puedo ayudarte con lluvia (incluso por hora exacta), alertas, inundaciones, socavones y la mochila de emergencia. Prueba una de las preguntas sugeridas.',
    };
  }
  if (!forecast) return { text: 'No tengo un pronóstico actualizado. Intenta actualizarlo en Inicio.', action: 'forecast' };

  const zone = forecast.timeZone;
  const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString('es-EC', { timeZone: zone });
  const today = day(now / 1000);
  const upcoming = forecast.hours.filter(hour => (hour.start + 3600) * 1000 > now);

  const withoutMorning = query.replace(/\b(esta|por la|en la|de la)\s+manana\b/g, ' ');
  const asksTomorrow = /\bmanana\b/.test(withoutMorning);
  const asksToday = /\bhoy\b|\besta (madrugada|manana|tarde|noche)\b/.test(query);
  const asksNow = /\b(ahora|ahorita|en este momento|actualmente)\b/.test(query);
  const asksDawn = /\bmadrugada\b/.test(query);
  const asksMorning = /\b(esta|por la|en la|de la)\s+manana\b/.test(query);
  const asksAfternoon = /\btarde\b/.test(query);
  const asksNight = /\bnoche\b/.test(query);

  const prefix = simulation ? 'Simulación. ' : '';
  const relativeHours = parseRelativeHours(query);
  if (relativeHours !== null) {
    const targetMs = now + relativeHours * 3600000;
    const match = upcoming.find(hour => hour.start * 1000 <= targetMs && (hour.start + 3600) * 1000 > targetMs);
    if (!match || match.probability === null) {
      return { text: prefix + 'No hay pronóstico disponible para esa hora. Puedes revisar las próximas 24 horas.', action: 'forecast' };
    }
    return formatHourAnswer(match, zone, day(match.start) !== today, simulation);
  }

  const parsedHour = parseClockHour(query);
  if (parsedHour.status === 'invalid') {
    return { text: 'No reconocí esa hora. Prueba con un formato como 16:00 o 4 de la tarde.', action: 'forecast' };
  }
  if (parsedHour.status === 'ok') {
    let targetHour = parsedHour.hour;
    let ambiguous = parsedHour.ambiguous;
    if (ambiguous) {
      if (asksAfternoon) { targetHour = targetHour < 12 ? targetHour + 12 : 12; ambiguous = false; }
      else if (asksNight) { targetHour = targetHour === 12 ? 0 : targetHour < 12 ? targetHour + 12 : targetHour; ambiguous = false; }
      else if (asksMorning || asksDawn) { targetHour = targetHour === 12 ? 0 : targetHour; ambiguous = false; }
    }
    const dayFiltered = upcoming.filter(hour =>
      asksTomorrow ? day(hour.start) !== today : asksToday ? day(hour.start) === today : true
    );
    const altHour = targetHour === 12 ? 0 : targetHour + 12;
    const match = dayFiltered.find(hour => {
      const clock = parseInt(localTime(hour.start, zone), 10);
      return ambiguous ? (clock === targetHour || clock === altHour) : clock === targetHour;
    });
    if (!match) {
      return { text: prefix + 'No hay pronóstico disponible para esa hora. Solo cuento con las próximas 24 horas.', action: 'forecast' };
    }
    if (match.probability === null) {
      return {
        text: prefix + 'No hay datos de probabilidad para las ' + localTime(match.start, zone) + '. Puedes revisar las próximas 24 horas.',
        action: 'forecast',
      };
    }
    return formatHourAnswer(match, zone, day(match.start) !== today, simulation);
  }

  if (asksNow) {
    const current = upcoming.find(hour => hour.probability !== null);
    if (!current) return { text: prefix + 'No hay datos disponibles para este momento. Puedes revisar las próximas 24 horas.', action: 'forecast' };
    return formatHourAnswer(current, zone, day(current.start) !== today, simulation);
  }

  const matchesPeriod = (hour: ForecastHour) => {
    const clock = parseInt(localTime(hour.start, zone), 10);
    if (asksDawn) return clock < 6;
    if (asksMorning) return clock >= 6 && clock < 12;
    if (asksAfternoon) return clock >= 12 && clock < 18;
    if (asksNight) return clock >= 18;
    return true;
  };

  const withData = upcoming.filter(hour => hour.probability !== null && matchesPeriod(hour));
  let candidates = withData.filter(hour => asksTomorrow ? day(hour.start) !== today : day(hour.start) === today);
  if (!candidates.length && !asksToday && !asksTomorrow) {
    candidates = withData;
  }
  if (!candidates.length) {
    return { text: prefix + 'No hay datos disponibles para ese período. Puedes revisar las próximas 24 horas.', action: 'forecast' };
  }
  const peak = candidates.reduce((best, hour) => hour.probability! > best.probability! ? hour : best);
  if (peak.probability === 0) {
    return { text: prefix + 'No se prevé lluvia para ese horario (0 % de probabilidad máxima).', action: 'forecast' };
  }
  return formatHourAnswer(peak, zone, day(peak.start) !== today, simulation);
}
