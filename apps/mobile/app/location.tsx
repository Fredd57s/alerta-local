import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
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
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const requestNumber = useRef(0);
  useEffect(() => () => { requestNumber.current++; }, []);

  const search = normalize(query.trim());
  const favoriteCantons = new Set(favorites.map(item => item.canton));
  const isFavorite = (place: Place) => favoriteCantons.has(place.canton);
  const filtered = places.filter(item =>
    (!favoritesOnly || isFavorite(item)) && normalize(item.name + ' ' + item.province).includes(search))
    .sort((left, right) => Number(isFavorite(right)) - Number(isFavorite(left)));

  function close() {
    requestNumber.current++;
    router.dismissTo('/');
  }

  function select(place: Place) {
    choosePlace(place);
    close();
  }

  async function locate() {
    const request = ++requestNumber.current;
    setBusy(true);
    setMessage('');
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (request !== requestNumber.current) return;
      if (!permission.granted) {
        setMessage('Permiso de ubicación denegado. Puedes buscar y elegir una ciudad manualmente.');
        return;
      }
      const { coords } = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      if (request !== requestNumber.current) return;
      select({ name: 'Mi ubicación', province: '', canton: null,
        latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      if (request === requestNumber.current) {
        setMessage('No se pudo obtener tu ubicación. Activa el GPS o elige una ciudad.');
      }
    } finally {
      if (request === requestNumber.current) setBusy(false);
    }
  }

  return <SafeAreaView style={s.page}>
    <ScrollView contentContainerStyle={[s.content, s.body]} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <Text accessibilityRole="header" style={[s.title, styles.title]}>Ubicación</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={close} style={styles.iconButton}>
          <Icon name="close" size={28} color={colors.white} />
        </Pressable>
      </View>
      <Action label={busy ? 'Buscando ubicación…' : 'Usar mi ubicación'} icon="locate" onPress={locate} disabled={busy} />
      <Text style={s.small}>El GPS envía coordenadas aproximadas para el pronóstico. Elige una ciudad para consultar sus avisos cantonales.</Text>
      {!!message && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.text}>{message}</Text>}
      <View style={styles.search}>
        <Text style={s.text}>Buscar ciudad o provincia</Text>
        <TextInput style={s.input} placeholder="Ej. Cuenca" accessibilityLabel="Buscar ciudad o provincia"
          value={query} onChangeText={setQuery} placeholderTextColor={colors.muted} />
      </View>
      <Pressable accessibilityRole="checkbox" accessibilityLabel="Solo favoritos" accessibilityState={{ checked: favoritesOnly }}
        onPress={() => setFavoritesOnly(value => !value)} style={[s.row, styles.filter]}>
        <Icon name={favoritesOnly ? 'checkbox' : 'square-outline'} />
        <Text style={[s.text, styles.flexText]}>Solo favoritos</Text>
      </Pressable>
      {!filtered.length && <Text accessibilityLiveRegion="polite" style={s.small}>
        {favoritesOnly && !favorites.length ? 'Aún no tienes ciudades favoritas.'
          : favoritesOnly ? 'Ningún favorito coincide con la búsqueda.' : 'Sin coincidencias en el catálogo disponible.'}
      </Text>}
      {filtered.map(item => {
        const favorite = isFavorite(item);
        return <View key={item.canton} style={[s.row, styles.placeRow]}>
          <Pressable accessibilityRole="button" style={[styles.flexText, styles.placeButton]} onPress={() => select(item)}>
            <Text style={s.text}>{item.name}, {item.province}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={(favorite ? 'Quitar de favoritos ' : 'Guardar en favoritos ') + item.name}
            style={styles.iconButton} onPress={() => toggleFavorite(item)}>
            <Icon name={favorite ? 'star' : 'star-outline'} color={colors.amber} />
          </Pressable>
        </View>;
      })}
    </ScrollView>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  title: { fontSize: 24, minWidth: 0 },
  flexText: { flex: 1, minWidth: 0 },
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  search: { gap: 6 },
  filter: { minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.panel, borderRadius: 16 },
  placeRow: { borderBottomWidth: 1, borderColor: colors.line },
  placeButton: { minHeight: 48, paddingVertical: 12, justifyContent: 'center' },
});
