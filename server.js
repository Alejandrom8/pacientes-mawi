

import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import Patient from "./index.js";

const app = express();
const PORT = process.env.PORT || 3000;

// __dirname for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Parse form submissions
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Simplest way to serve HTML/CSS/JS files:
// Put your static assets in a folder named "public" next to this server.js
// e.g. public/styles.css, public/app.js, public/anything.html
app.use(express.static(path.join(__dirname, 'public')));

function escapeCsv(value) {
  // Minimal CSV escaping for commas/quotes/newlines
  const s = String(value ?? '');
  if (/[\n\r",]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function buildCsvRow(fields) {
  return fields.map(escapeCsv).join(',');
}

// GET / -> returns an HTML page with a form: id, start, minutes
app.get('/', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>ECG CSV Export </title>
    <!-- Optional: if you create public/styles.css, it will load automatically -->
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    <main class="container">
      <h1 class="title">Obtener Paciente ECG</h1>
      <h4>(Para el amor de mi vida ❤️)</h4>
      <p class="subtitle">Ingresa los datos por favor mi hermosa princesa y descarga el archivo en formato CSV.</p>

      <form method="POST" action="/" class="card form">
        <div class="field">
          <label for="id">ID del Paciente</label>
          <input id="id" name="id" placeholder="Ej. 30" required />
        </div>

        <div class="field">
          <label for="start">Hora de inicio (HH:mm:ss)</label>
          <input id="start" name="start" placeholder="24:22:33" pattern="^\\d{2}:\\d{2}:\\d{2}$" required />
        </div>

        <div class="field">
          <label for="minutes">Duración (minutos)</label>
          <input id="minutes" name="minutes" type="number" min="1" step="1" placeholder="10" required />
        </div>

        <button type="submit" class="btn-primary">Descargar CSV</button>
      </form>
    </main>
    <!-- Optional: if you create public/app.js, it will load automatically -->
    <script src="/app.js" defer></script>
  </body>
</html>`);
});

// POST / -> receives id, start, minutes and returns a downloadable CSV
app.post('/', async (req, res) => {
  const id = (req.body?.id ?? '').toString().trim();
  const start = (req.body?.start ?? '').toString().trim();
  const minutesRaw = (req.body?.minutes ?? '').toString().trim();

  // Basic validation
  if (!id || !start || !minutesRaw) {
    return res.status(400).type('text').send('Faltan campos: id, start, minutes');
  }
  if (!/^\d{2}:\d{2}:\d{2}$/.test(start)) {
    return res.status(400).type('text').send('Formato inválido para start. Usa HH:mm:ss');
  }
  const minutes = Number(minutesRaw);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    return res.status(400).type('text').send('minutes debe ser un número entero positivo');
  }

  // Build a simple CSV. (Aquí puedes expandirlo para incluir datos ECG reales.)

  const patient = new Patient(id, start, minutesRaw);
  const csv = await patient.fetchData();

  const safeId = id.replace(/[^a-z0-9_-]+/gi, '_');
  const filename = `ecg_${safeId}_${start.replace(/:/g, '')}_${minutes}m.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.status(200).send(csv);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});