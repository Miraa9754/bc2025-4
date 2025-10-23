import http from 'http';
import fs from 'fs/promises';
import { Command } from 'commander';
import { XMLBuilder } from 'fast-xml-parser';

const program = new Command();

program
  .requiredOption('-i, --input <path>', 'шлях до JSON файлу')
  .requiredOption('-H, --host <host>', 'адреса сервера')
  .requiredOption('-p, --port <port>', 'порт сервера');

program.parse(process.argv);
const options = program.opts();

// --- Перевірка чи файл існує ---
try {
  await fs.access(options.input);
} catch {
  console.error('Cannot find input file');
  process.exit(1);
}

// --- Створення HTTP-сервера ---
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${options.host}:${options.port}`);
    const humidity = url.searchParams.get('humidity') === 'true';
    const minRainfall = parseFloat(url.searchParams.get('min_rainfall'));

    const data = JSON.parse(await fs.readFile(options.input, 'utf-8'));

    // --- Фільтрація ---
    let filtered = data;
    if (!isNaN(minRainfall)) {
      filtered = filtered.filter(r => r.Rainfall > minRainfall);
    }

    // --- Формування XML ---
    const xmlData = {
      weather_data: {
        record: filtered.map(r => {
          const record = {
            rainfall: r.Rainfall,
            pressure3pm: r.Pressure3pm,
          };
          if (humidity) record.humidity = r.Humidity3pm;
          return record;
        }),
      },
    };

    const builder = new XMLBuilder({ format: true });
    const xmlContent = builder.build(xmlData);

    res.writeHead(200, { 'Content-Type': 'application/xml' });
    res.end(xmlContent);
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end('Server error: ' + err.message);
  }
});

// --- Запуск сервера ---
server.listen(options.port, options.host, () => {
  console.log(`Server running at http://${options.host}:${options.port}`);
});
