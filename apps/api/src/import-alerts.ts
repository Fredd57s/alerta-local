import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';
import { validateBulletin } from './alerts';

async function run() {
  const path = process.argv[2];
  if (!path) throw new Error('Indica la ruta al archivo JSON.');
  const data = JSON.parse(await readFile(path, 'utf8'));
  if (!Array.isArray(data)) throw new Error('Se espera una lista de boletines.');
  const entries = data.map(validateBulletin);
  if (new Set(entries.map(item => item.id)).size !== entries.length) {
    throw new Error('Hay identificadores repetidos.');
  }
  const database = new PrismaClient();
  try {
    await database.$transaction(entries.map(entry => database.bulletin.upsert({
      where: { id: entry.id }, create: entry, update: entry,
    })));
    console.log('Boletines procesados:', entries.length);
  } finally {
    await database.$disconnect();
  }
}

run().catch(error => { console.error(error.message); process.exitCode = 1; });
