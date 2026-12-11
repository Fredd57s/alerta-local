import type { Hazard } from '@alerta/contracts';

export const officialAlerts = 'https://servicios.inamhi.gob.ec/alertas/';
export const emergencySource = 'https://www.ecu911.gob.ec/gestion-de-la-atencion-de-emergencias/';
const floodSource = 'https://www.gestionderiesgos.gob.ec/inamhi-lluvias-y-tormentas-electricas-en-distintos-sectores-del-pais/';
const groundSource = 'https://www.ecu911.gob.ec/en-el-primer-trimestre-de-2022-el-ecu-911-ha-coordinado-la-atencion-de-314-emergencias-por-lluvias-en-pichincha-napo-y-orellana/';

export const guides = {
  rain: {
    title: 'Lluvia intensa', icon: 'rainy-outline', source: floodSource,
    steps: [
      'Prepara una mochila de emergencia y acuerda un punto de encuentro familiar.',
      'Evita cruzar calles inundadas a pie o en vehículo. Mantente lejos de ríos crecidos.',
      'Revisa los avisos oficiales y las restricciones de paso antes de retomar tu ruta.',
    ],
  },
  flood: {
    title: 'Inundaciones', icon: 'water-outline', source: floodSource,
    steps: [
      'Identifica con tu familia una zona alta y una ruta de evacuación.',
      'Dirígete a una zona alta por una ruta segura. No camines ni conduzcas por agua acumulada.',
      'Regresa cuando las autoridades lo indiquen. Evita cables caídos y agua contaminada.',
    ],
  },
  sinkhole: {
    title: 'Socavones', icon: 'warning-outline', source: groundSource,
    steps: [
      'Presta atención a grietas o hundimientos y a los cierres de vías.',
      'Aléjate del borde y evita cruzar la zona. Ante peligro inmediato, llama al 9-1-1 desde un lugar seguro.',
      'Respeta el perímetro de seguridad y espera la habilitación oficial de la vía.',
    ],
  },
} as const;

export const hazards = Object.keys(guides) as Hazard[];
export const supplies = ['Agua potable', 'Alimentos no perecederos', 'Linterna y pilas', 'Botiquín y medicamentos personales', 'Documentos protegidos', 'Radio y cargador portátil'];
