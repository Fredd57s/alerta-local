import type { Forecast, Hazard } from '@alerta/contracts';
import { guides, supplies } from './guides';
import { localTime } from './weather';

export interface Answer {
  text: string;
  action?: 'forecast' | 'alerts' | 'guide';
  hazard?: Hazard;
}

export function answerQuestion(question: string, forecast: Forecast | null, simulation: boolean, now: number): Answer {
  const query = question.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
  if (/mochila|botiquin|kit de emergencia/.test(query)) {
    return { text: 'Prepara tu mochila con estos elementos. ' + supplies.join(', ') + '.', action: 'guide' };
  }
  if (/alerta|avisos?|riesgo|se (va a )?inundara|habra inundaci|probabilidad de inundaci/.test(query)) {
    return { text: 'Consulta los avisos para el cantón elegido. La probabilidad de lluvia por sí sola no indica si habrá inundaciones.', action: 'alerts' };
  }
  let hazard: Hazard | undefined;
  if (/socav|hundimiento|grieta/.test(query)) hazard = 'sinkhole';
  else if (/inund|desbord|crecida/.test(query)) hazard = 'flood';
  else if (/preven|proteger|que (hago|hacer)|prepar/.test(query)) hazard = 'rain';
  if (hazard) return { text: guides[hazard].steps[1], action: 'guide', hazard };
  if (!/llov|lluev|lluv|clima|pronostico|tiempo|precipita/.test(query)) {
    return { text: 'Puedo ayudarte con lluvia, alertas, inundaciones, socavones y la mochila de emergencia. Prueba una de las preguntas sugeridas.' };
  }
  if (!forecast) return { text: 'No tengo un pronóstico actualizado. Intenta actualizarlo en Inicio.', action: 'forecast' };
  const zone = forecast.timeZone;
  const day = (seconds: number) => new Date(seconds * 1000).toLocaleDateString('es-EC', { timeZone: zone });
  const today = day(now / 1000);
  const tomorrow = /manana/.test(query) && !/esta manana|por la manana/.test(query);
  const candidates = forecast.hours.filter(hour => {
    if (hour.probability === null || (hour.start + 3600) * 1000 <= now) return false;
    const clock = parseInt(localTime(hour.start, zone), 10);
    if (tomorrow ? day(hour.start) === today : day(hour.start) !== today) return false;
    if (/tarde/.test(query)) return clock >= 12 && clock < 18;
    if (/noche/.test(query)) return clock >= 18;
    if (/esta manana|por la manana/.test(query)) return clock < 12;
    return true;
  });
  if (!candidates.length) return { text: 'No hay datos disponibles para ese período. Puedes revisar las próximas 24 horas.', action: 'forecast' };
  const peak = candidates.reduce((best, hour) => hour.probability! > best.probability! ? hour : best);
  const prefix = simulation ? 'Simulación. ' : '';
  return {
    text: prefix + (tomorrow ? 'Mañana a las ' : 'A las ') + localTime(peak.start, zone) +
      ' hay un ' + peak.probability + ' % de probabilidad de lluvia.',
    action: 'forecast',
  };
}
