import { useState } from 'react';
import { ActivityIndicator, ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useData } from '../../src/state';
import { Action, colors, ExternalLink, Icon, Screen, s } from '../../src/ui';
import { hourLabel, localTime, period, placeKey } from '../../src/weather';
import { ForecastChart } from '../../src/ForecastChart';

export default function Home() {
  const { place, simulation } = useData();
  return <Screen title="Alerta Local">
    <HomeDetails key={placeKey(place) + String(simulation)} />
  </Screen>;
}

function HomeDetails() {
  const { forecast, simulation, place, refresh, status, feed, bulletins, toggleSimulation, now } = useData();
  const [selected, setSelected] = useState(simulation ? 1 : 0);
  const [expanded, setExpanded] = useState(false);
  const hours = forecast?.hours ?? [];
  const page = Math.floor(selected / 4) * 4;
  const hour = hours[selected];
  const zone = forecast?.timeZone || 'America/Guayaquil';
  const saved = !simulation && status === 'saved';
  const unavailable = !simulation && (!place.canton || feed?.status === 'unavailable');
  const notice = () => {
    if (simulation) return 'Simulación · Lluvia intensa';
    if (!place.canton) return 'Elegir cantón para ver avisos';
    if (unavailable) return 'Consultar fuentes oficiales';
    if (!feed) return 'Consultando avisos…';
    return bulletins[0]?.title || 'Consultar avisos del cantón';
  };
  const date = (seconds: number) => new Date(seconds * 1000).toLocaleDateString('es-EC', {
    timeZone: zone, day: 'numeric', month: 'short',
  });
  const isToday = simulation || (hour && date(hour.start) === date(now / 1000));
  return <>
    {saved && <Text style={styles.saved}>Datos guardados · {date(forecast!.fetchedAt / 1000)} · {localTime(forecast!.fetchedAt / 1000, zone)}</Text>}
    <ImageBackground source={place.canton === '0101' ? require('../../assets/cuenca.png') : require('../../assets/sky.png')}
      style={styles.hero} imageStyle={{ width: '100%', height: '100%' }} resizeMode="cover">
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <LinearGradient id="shade" x1="0%" y1="0%" x2="90%" y2="25%">
            <Stop offset="0" stopColor={colors.dark} stopOpacity={0.8} />
            <Stop offset="0.5" stopColor={colors.dark} stopOpacity={0.48} />
            <Stop offset="1" stopColor={colors.dark} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#shade)" />
      </Svg>
      {hour ? <>
        <Text style={styles.number}>{hourLabel(hour)}</Text>
        <Text style={styles.subtitle}>Probabilidad de lluvia</Text>
        <Text style={styles.range}>{isToday ? '' : date(hour.start) + ' · '}{period(hour, zone)}</Text>
        {hour.precipitation !== null && <Text style={styles.amount}>{hour.precipitation.toFixed(1)} mm previstos</Text>}
      </> : status === 'loading' ?
        <ActivityIndicator color={colors.aqua} size="large" accessibilityLabel="Cargando pronóstico" /> :
        <View style={s.box}>
          <Text style={s.heading}>Pronóstico sin conexión</Text>
          <Text style={s.small}>Revisa tu conexión y la disponibilidad del servidor.</Text>
          <Action label="Reintentar" onPress={refresh} icon="refresh" />
        </View>}
    </ImageBackground>
    <View style={s.body}>
      {!!hour && <>
        <View style={s.row}>
          <Text style={[s.heading, { flex: 1 }]}>{saved ? 'Historial guardado' : 'Próximas horas'}</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setExpanded(!expanded)}>
            <Text style={s.linkText}>{expanded ? 'Ocultar lista' : 'Ver 24 h'}</Text>
          </Pressable>
        </View>
        <ForecastChart hours={hours.slice(page, page + 4)} zone={zone} selected={selected - page}
          onSelect={index => setSelected(page + index)} />
      </>}
      <Action label={notice()} icon={simulation || bulletins.length ? 'warning-outline' : 'notifications-outline'}
        tone={simulation || bulletins.length ? 'warning' : 'plain'}
        onPress={() => router.navigate(place.canton ? '/alerts' : '/location')} />
      <Action label="Preguntar por voz" tone="outline" icon="mic-outline" onPress={() => router.navigate('/assistant')} />
      {expanded && !!hour && <View style={s.box}>
        {hours.map((item, index) => <Pressable accessibilityRole="button" key={item.start}
          onPress={() => { setSelected(index); setExpanded(false); }} style={[s.row, { paddingVertical: 9 }]}>
          <Text style={[s.text, { flex: 1 }]}>{date(item.start)} · {localTime(item.start, zone)}</Text>
          <Text style={s.text}>{hourLabel(item)}</Text>
          <Text style={s.small}>{item.precipitation === null ? '—' : item.precipitation.toFixed(1) + ' mm'}</Text>
        </Pressable>)}
      </View>}
      {!simulation && <>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <ExternalLink label="Datos de Open-Meteo" url="https://open-meteo.com/" />
          <Pressable accessibilityLabel="Actualizar" accessibilityRole="button" onPress={refresh} hitSlop={10} style={s.row}>
            <Text style={s.small}>{forecast ? localTime(forecast.fetchedAt / 1000, zone) : 'Actualizar'}</Text>
            <Icon name="refresh" size={19} />
          </Pressable>
        </View>
        <Action label="Probar simulación de Cuenca" icon="flask-outline" tone="plain" onPress={toggleSimulation} />
      </>}
    </View>
  </>;
}

const shadow = { textShadowColor: '#02182c', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 9 };
const styles = StyleSheet.create({
  hero: { minHeight: 240, width: '100%', overflow: 'hidden', padding: 20, backgroundColor: colors.panel, justifyContent: 'flex-start' },
  number: { ...shadow, color: colors.white, fontSize: 65, fontWeight: '800', letterSpacing: -2 },
  subtitle: { ...shadow, color: colors.white, fontSize: 20, fontWeight: '700' },
  range: { ...shadow, color: colors.white, fontWeight: '600', fontSize: 19, marginTop: 5 },
  amount: { color: colors.white, backgroundColor: '#04192ad9', alignSelf: 'flex-start', marginTop: 8,
    fontSize: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 16 },
  saved: { backgroundColor: colors.amber, color: colors.dark, padding: 10, fontWeight: '700', textAlign: 'center' },
});
