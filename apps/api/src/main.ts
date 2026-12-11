import 'reflect-metadata';
import 'dotenv/config';
import { BadRequestException, Controller, Get, Module, Query } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiQuery, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ForecastService } from './forecast';
import { AlertsService } from './alerts';
import { findPlaces } from './locations';

@Controller()
class AppController {
  constructor(private readonly weather: ForecastService, private readonly alerts: AlertsService) {}

  @Get('health')
  health() { return { status: 'ok' }; }

  @Get('locations')
  @ApiQuery({ name: 'query', required: false, example: 'Cuenca' })
  locations(@Query('query') query = '') {
    if (typeof query !== 'string') throw new BadRequestException();
    return findPlaces(query);
  }

  @Get('forecast')
  @ApiQuery({ name: 'lat', example: '-2.8974' })
  @ApiQuery({ name: 'lon', example: '-79.0045' })
  forecast(@Query('lat') lat: string, @Query('lon') lon: string) {
    return this.weather.get(lat, lon);
  }

  @Get('alerts')
  @ApiQuery({ name: 'cantonId', example: '0101' })
  notices(@Query('cantonId') cantonId: string) { return this.alerts.get(cantonId); }
}

@Module({ controllers: [AppController], providers: [ForecastService, AlertsService] })
class AppModule {}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.enableCors({ origin: process.env.WEB_ORIGIN || 'http://localhost:8081' });
  const config = new DocumentBuilder().setTitle('Alerta Local').setVersion('1.0').build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, config));
  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}

bootstrap();
