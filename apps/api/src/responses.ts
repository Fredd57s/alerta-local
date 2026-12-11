import { ApiProperty } from '@nestjs/swagger';
import type { AlertFeed, Bulletin, Forecast, ForecastHour, Hazard, Place } from '@alerta/contracts';

export class LocationResponse implements Place {
  @ApiProperty({ example: 'Cuenca' }) name!: string;
  @ApiProperty({ example: 'Azuay' }) province!: string;
  @ApiProperty({ example: '0101', pattern: '^[0-9]{4}$' }) canton!: string;
  @ApiProperty({ example: -2.8974 }) latitude!: number;
  @ApiProperty({ example: -79.0045 }) longitude!: number;
}

class HourResponse implements ForecastHour {
  @ApiProperty({ description: 'Inicio del intervalo en segundos Unix.' }) start!: number;
  @ApiProperty({ type: Number, minimum: 0, maximum: 100, nullable: true, description: 'Probabilidad de precipitación en %.' })
  probability!: number | null;
  @ApiProperty({ type: Number, minimum: 0, nullable: true, description: 'Precipitación en mm durante la hora.' })
  precipitation!: number | null;
}

export class ForecastResponse implements Forecast {
  @ApiProperty({ description: 'Instante de descarga en milisegundos Unix.' }) fetchedAt!: number;
  @ApiProperty({ example: 'America/Guayaquil' }) timeZone!: string;
  @ApiProperty({ type: [HourResponse], minItems: 24, maxItems: 24 }) hours!: HourResponse[];
}

class BulletinResponse implements Bulletin {
  @ApiProperty() id!: string;
  @ApiProperty({ example: '0101' }) canton!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ enum: ['rain', 'flood', 'sinkhole'] }) hazard!: Hazard;
  @ApiProperty() source!: string;
  @ApiProperty({ format: 'uri' }) url!: string;
  @ApiProperty({ format: 'date-time' }) startsAt!: string;
  @ApiProperty({ format: 'date-time' }) endsAt!: string;
  @ApiProperty({ format: 'date-time' }) checkedAt!: string;
}

export class AlertsResponse implements AlertFeed {
  @ApiProperty({ enum: ['manual', 'unavailable'] }) status!: AlertFeed['status'];
  @ApiProperty({ type: [BulletinResponse] }) bulletins!: BulletinResponse[];
}
