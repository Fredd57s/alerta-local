import type { Place } from '@alerta/contracts';

export const places: Place[] = [
  { name: 'Cuenca', province: 'Azuay', canton: '0101', latitude: -2.8974, longitude: -79.0045 },
  { name: 'Guayaquil', province: 'Guayas', canton: '0901', latitude: -2.1894, longitude: -79.8891 },
  { name: 'Quito', province: 'Pichincha', canton: '1701', latitude: -0.2202, longitude: -78.5127 },
  { name: 'Loja', province: 'Loja', canton: '1101', latitude: -3.9931, longitude: -79.2042 },
  { name: 'Ambato', province: 'Tungurahua', canton: '1801', latitude: -1.2491, longitude: -78.6168 },
  { name: 'Riobamba', province: 'Chimborazo', canton: '0601', latitude: -1.6636, longitude: -78.6546 },
  { name: 'Machala', province: 'El Oro', canton: '0701', latitude: -3.2581, longitude: -79.9554 },
  { name: 'Manta', province: 'Manabí', canton: '1308', latitude: -0.9677, longitude: -80.7089 },
  { name: 'Portoviejo', province: 'Manabí', canton: '1301', latitude: -1.0546, longitude: -80.4545 },
  { name: 'Esmeraldas', province: 'Esmeraldas', canton: '0801', latitude: 0.9682, longitude: -79.6517 },
  { name: 'Durán', province: 'Guayas', canton: '0907', latitude: -2.1685, longitude: -79.8305 },
  { name: 'Babahoyo', province: 'Los Ríos', canton: '1201', latitude: -1.8022, longitude: -79.5344 },
];

export function findPlaces(query: string) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const search = normalize(query.trim());
  return places.filter(place => normalize(place.name + ' ' + place.province).includes(search));
}
