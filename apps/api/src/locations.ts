import type { Place } from '@alerta/contracts';

// Canton codes from INEC's 2026 classifier. Sources and scope in docs/backend.md.
export const places: (Place & { canton: string })[] = [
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
  { name: 'Guaranda', province: 'Bolívar', canton: '0201', latitude: -1.59106, longitude: -78.99903 },
  { name: 'Azogues', province: 'Cañar', canton: '0301', latitude: -2.73982, longitude: -78.84561 },
  { name: 'Tulcán', province: 'Carchi', canton: '0401', latitude: 0.8124, longitude: -77.71709 },
  { name: 'Latacunga', province: 'Cotopaxi', canton: '0501', latitude: -0.93424, longitude: -78.6152 },
  { name: 'Ibarra', province: 'Imbabura', canton: '1001', latitude: 0.34881, longitude: -78.12462 },
  { name: 'Macas', province: 'Morona Santiago', canton: '1401', latitude: -2.30741, longitude: -78.12026 },
  { name: 'Tena', province: 'Napo', canton: '1501', latitude: -0.9961, longitude: -77.81315 },
  { name: 'Puyo', province: 'Pastaza', canton: '1601', latitude: -1.49156, longitude: -78.00337 },
  { name: 'Zamora', province: 'Zamora Chinchipe', canton: '1901', latitude: -4.06446, longitude: -78.95123 },
  { name: 'Puerto Baquerizo Moreno', province: 'Galápagos', canton: '2001', latitude: -0.90172, longitude: -89.61021 },
  { name: 'Puerto Villamil', province: 'Galápagos', canton: '2002', latitude: -0.95542, longitude: -90.96654 },
  { name: 'Puerto Ayora', province: 'Galápagos', canton: '2003', latitude: -0.74018, longitude: -90.3138 },
  { name: 'Nueva Loja', province: 'Sucumbíos', canton: '2101', latitude: 0.086, longitude: -76.89528 },
  { name: 'Puerto Francisco de Orellana', province: 'Orellana', canton: '2201', latitude: -0.44967, longitude: -76.99724 },
  { name: 'Santo Domingo', province: 'Santo Domingo de los Tsáchilas', canton: '2301', latitude: -0.25368, longitude: -79.17628 },
  { name: 'Santa Elena', province: 'Santa Elena', canton: '2401', latitude: -2.22652, longitude: -80.85807 },
];

const aliases: Record<string, string> = {
  '0907': 'Eloy Alfaro', '1001': 'San Miguel de Ibarra', '2001': 'San Cristóbal',
  '2002': 'Isabela', '2003': 'Santa Cruz', '2101': 'Lago Agrio', '2201': 'El Coca',
  '2301': 'Santo Domingo de los Colorados',
};

export function placeByCanton(canton: unknown) {
  return places.find(place => place.canton === canton);
}

export function findPlaces(query: string) {
  const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '')
    .toLowerCase().trim().replace(/\s+/g, ' ');
  const search = normalize(query);
  return places.filter(({ name, province, canton }) =>
    normalize([name, province, canton, aliases[canton]].join(' ')).includes(search));
}
