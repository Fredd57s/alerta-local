import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import type { Place } from '@alerta/contracts';
import { useData } from '../src/state';
import { Action, colors, Icon, s } from '../src/ui';

function normalize(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export default function LocationPicker() {
  const { places, choosePlace, favorites, toggleFavorite } = useData();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const requestNumber = useRef(0);
  useEffect(() => () => { requestNumber.current++; }, []);
  const isFavorite = (place: Place) => favorites.some(item => item.canton === place.canton);
  const filtered = places.filter(item => normalize(item.name + ' ' + item.province).includes(normalize(query.trim())))
    .sort((left, right) => Number(isFavorite(right)) - Number(isFavorite(left)));
  function select(place: Place) {
    requestNumber.current++;
    setBusy(false);
    choosePlace(place);
    router.dismissTo('/');
  }

  async function locate() {
    const request = ++requestNumber.current;
    setBusy(true);
    setMessage('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (request !== requestNumber.current) return;
      if (!permission.granted) {
        setMessage('Permiso de ubicación denegado. Elige una ciudad de la lista.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (request !== requestNumber.current) return;
      select({ name: 'Mi ubicación', province: '', canton: null,
        latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      setMessage('No se pudo obtener tu ubicación. Activa el GPS o elige una ciudad.');
    } finally { setBusy(false); }
  }

  return <SafeAreaView style={s.page}>
    <ScrollView contentContainerStyle={[s.content, s.body]} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <Text style={s.title}>Ubicación</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={() => router.dismissTo('/')} hitSlop={12}>
          <Icon name="close" size={28} color={colors.white} />
        </Pressable>
      </View>
      <Action label={busy ? 'Buscando ubicación…' : 'Usar mi ubicación'} icon="locate" onPress={locate} disabled={busy} />
      <Text style={s.small}>El GPS envía coordenadas aproximadas para el pronóstico. Elige una ciudad para consultar sus avisos cantonales.</Text>
      {!!message && <Text style={s.text}>{message}</Text>}
      <TextInput style={s.input} placeholder="Buscar ciudad o provincia" accessibilityLabel="Buscar ciudad o provincia"
        value={query} onChangeText={setQuery} placeholderTextColor={colors.muted} />
      {!filtered.length && <Text style={s.small}>Sin coincidencias en el catálogo disponible.</Text>}
      {filtered.map(item => <View key={item.canton} style={[s.row, { borderBottomWidth: 1, borderColor: colors.line }]}>
        <Pressable accessibilityRole="button" style={{ flex: 1, paddingVertical: 12 }} onPress={() => select(item)}>
          <Text style={s.text}>{item.name}, {item.province}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={(isFavorite(item) ? 'Quitar de favoritos ' : 'Guardar en favoritos ') + item.name}
          hitSlop={10} onPress={() => toggleFavorite(item)}>
          <Icon name={isFavorite(item) ? 'star' : 'star-outline'} color={colors.amber} />
        </Pressable>
      </View>)}
    </ScrollView>
  </SafeAreaView>;
}
