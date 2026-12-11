import 'reflect-metadata';
import { BadRequestException, Controller, Get, Header, Module, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import {
  ApiBadGatewayResponse, ApiBadRequestResponse, ApiGatewayTimeoutResponse, ApiOkResponse,
  ApiOperation, ApiQuery, ApiServiceUnavailableResponse, ApiTags, DocumentBuilder, SwaggerModule,
} from '@nestjs/swagger';
import { ForecastService } from './forecast';
import { AlertsService } from './alerts';
import { findPlaces, placeByCanton } from './locations';
import { AlertsResponse, ForecastResponse, LocationResponse } from './responses';

@Controller()
class AppController {
  constructor(private readonly weather: ForecastService, private readonly alerts: AlertsService) {}

  @Get('health')
  @ApiTags('Estado')
  @ApiOperation({ summary: 'Comprobar que la API responde, sin consultar servicios externos' })
  @ApiOkResponse({ schema: { type: 'object', properties: { status: { type: 'string', example: 'ok' } } } })
  health() { return { status: 'ok' }; }

  @Get('locations')
  @ApiTags('Ubicaciones')
  @ApiOperation({ summary: 'Buscar por localidad, provincia, alias o código cantonal' })
  @ApiQuery({ name: 'query', required: false, description: 'Sin filtro devuelve el catálogo completo.' })
  @ApiOkResponse({ type: [LocationResponse] })
  @ApiBadRequestResponse({ description: 'Filtro repetido o demasiado largo.' })
  locations(@Query('query') query = '') {
    if (typeof query !== 'string' || query.length > 100) {
      throw new BadRequestException('Envía un solo filtro de hasta 100 caracteres.');
    }
    return findPlaces(query);
  }

  @Get('forecast')
  @Header('Cache-Control', 'no-store')
  @ApiTags('Pronóstico')
  @ApiOperation({
    summary: 'Consultar 24 intervalos de precipitación desde la hora en curso',
    description: 'Envía lat y lon juntos o solo cantonId para usar el punto de referencia del catálogo. ' +
      'Un valor null indica un dato ausente. La lluvia prevista no determina el riesgo de inundación.',
  })
  @ApiQuery({ name: 'lat', required: false, type: Number, description: 'Latitud de −90 a 90, por ejemplo −2.8974.' })
  @ApiQuery({ name: 'lon', required: false, type: Number, description: 'Longitud de −180 a 180, por ejemplo −79.0045.' })
  @ApiQuery({ name: 'cantonId', required: false, description: 'Código de cuatro dígitos, por ejemplo 0101.' })
  @ApiOkResponse({ type: ForecastResponse })
  @ApiBadRequestResponse({ description: 'Coordenadas o cantón inválidos, o combinación ambigua.' })
  @ApiBadGatewayResponse({ description: 'Datos meteorológicos inválidos o sin cobertura horaria.' })
  @ApiServiceUnavailableResponse({ description: 'Proveedor meteorológico no disponible.' })
  @ApiGatewayTimeoutResponse({ description: 'Se agotó el tiempo de espera del proveedor.' })
  forecast(@Query('lat') lat?: string, @Query('lon') lon?: string, @Query('cantonId') cantonId?: string) {
    if (cantonId === undefined) return this.weather.get(lat, lon);
    if (lat !== undefined || lon !== undefined) {
      throw new BadRequestException('Elige coordenadas o un cantón, sin combinarlos.');
    }
    const place = placeByCanton(cantonId);
    if (!place) throw new BadRequestException('Elige un cantón del catálogo.');
    return this.weather.get(String(place.latitude), String(place.longitude));
  }

  @Get('alerts')
  @Header('Cache-Control', 'no-store')
  @ApiTags('Boletines')
  @ApiOperation({ summary: 'Consultar boletines vigentes revisados manualmente por cantón' })
  @ApiQuery({ name: 'cantonId', example: '0101' })
  @ApiOkResponse({ type: AlertsResponse, description: 'unavailable indica que no se pudo consultar la base.' })
  @ApiBadRequestResponse({ description: 'Se requiere un código del catálogo.' })
  notices(@Query('cantonId') cantonId: string) { return this.alerts.get(cantonId); }
}

@Module({ controllers: [AppController], providers: [ForecastService, AlertsService] })
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create(AppModule);
  app.enableCors({ origin: process.env.WEB_ORIGIN || 'http://localhost:8081' });
  const config = new DocumentBuilder().setTitle('Alerta Local').setVersion('1.1')
    .setDescription('Pronósticos de Open-Meteo y boletines de revisión manual en Ecuador.').build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  return app;
}
