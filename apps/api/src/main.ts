import 'reflect-metadata';
import 'dotenv/config';
import { BadRequestException, Body, Controller, Get, Module, Post, Query, Req } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiQuery, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ForecastService } from './forecast';
import { AlertsService } from './alerts';
import { AssistantService } from './assistant';
import { findPlaces } from './locations';

@Controller()
class AppController {
  constructor(
    private readonly weather: ForecastService,
    private readonly alerts: AlertsService,
    private readonly assistant: AssistantService,
  ) {}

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

  @Post('assistant')
  ask(@Body() body: unknown, @Req() req: { ip?: string }) {
    return this.assistant.ask(body, req.ip || 'local');
  }
}

@Module({ controllers: [AppController], providers: [ForecastService, AlertsService, AssistantService] })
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
