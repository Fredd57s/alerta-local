import { Image, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { Hazard } from '@alerta/contracts';
import { useData } from '../../src/state';
import { Action, colors, ExternalLink, Icon, s, Screen } from '../../src/ui';
import { guides, officialAlerts } from '../../src/guides';
import { LocationMap } from '../../src/LocationMap';

function Guidance({ hazard }: { hazard: Hazard }) {
  return <>
    <Text style={s.heading}>Qué hacer</Text>
    <View style={s.row}>
      <Icon name={guides[hazard].icon} size={28} />
      <Text style={[s.text, { flex: 1 }]}>{guides[hazard].steps[1]}</Text>
    </View>
    <Action label="Ver guía de prevención" onPress={() => router.navigate({ pathname: '/prevention', params: { hazard } })} />
  </>;
}

const dateLabel = (date: string) => new Date(date).toLocaleString('es-EC', {
  month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil',
});

export default function Alerts() {
  const { simulation, toggleSimulation, place, feed, bulletins, refresh } = useData();
  const { latitude, longitude } = place;
  const area = [longitude - 0.04, latitude - 0.025, longitude + 0.04, latitude + 0.025].join(',');
  const mapUrl = 'https://www.openstreetmap.org/export/embed.html?bbox=' + area + '&layer=mapnik&marker=' + latitude + ',' + longitude;
  const status = () => {
    if (!place.canton) return 'Elige una ciudad para consultar los avisos de su cantón.';
    if (!feed) return 'Consultando los avisos del cantón…';
    if (feed.status === 'unavailable') return 'Avisos sin verificar. Consulta el portal oficial para información vigente.';
    return 'Sin boletines vigentes en el registro manual. Revisa también los canales oficiales.';
  };
  return <Screen title="Alertas" icon="warning">
    {simulation ? <>
      <Image source={require('../../assets/demoMap.png')} accessibilityLabel="Mapa ficticio del simulacro" style={{ width: '100%', height: 214 }} />
      <View style={s.body}>
        <Text style={[s.small, { color: colors.amber }]}>Simulación · Zona ilustrativa</Text>
        <Text style={s.title}>Lluvia intensa</Text>
        <Text style={s.text}>16:00 – 19:00</Text>
        <Guidance hazard="rain" />
      </View>
    </> : <>
      {place.canton && <LocationMap key={mapUrl} url={mapUrl} />}
      <View style={s.body}>
        {place.canton && <Text style={s.small}>El marcador indica el centro de la localidad.</Text>}
        {!bulletins.length && <View style={s.box}>
          <Text style={s.heading}>Avisos del cantón</Text>
          <Text style={s.text}>{status()}</Text>
          {!place.canton && <Action label="Elegir ciudad" onPress={() => router.push('/location')} />}
        </View>}
        {bulletins.map(item => <View key={item.id} style={s.box}>
          <Text style={[s.heading, { color: colors.amber }]}>{item.title}</Text>
          <Text style={s.text}>Del {dateLabel(item.startsAt)} al {dateLabel(item.endsAt)}</Text>
          <Text style={s.small}>Revisión manual · {dateLabel(item.checkedAt)}</Text>
          <ExternalLink label={item.source} url={item.url} />
          <Guidance hazard={item.hazard} />
        </View>)}
        <ExternalLink label="Avisos oficiales del INAMHI" url={officialAlerts} />
        <Action label="Actualizar avisos" tone="outline" icon="refresh" onPress={refresh} />
        <Action label="Probar simulación de Cuenca" icon="flask-outline" tone="plain" onPress={toggleSimulation} />
      </View>
    </>}
  </Screen>;
}
