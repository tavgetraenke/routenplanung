const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(express.json());

// CORS: nur eigene Domain erlauben (anpassen!)
app.use(cors({
  origin: [
    'https://tav-getraenke.de',
    'https://www.tav-getraenke.de',
    'https://tav-shop.de',
    'https://routenplanung.tav-getraenke.de',
    'http://localhost:3000' // für lokale Tests
  ]
}));

const MRO_API_TOKEN = process.env.MRO_API_TOKEN; // aus Umgebungsvariable
const MRO_BASE = 'https://planner.myrouteonline.com/ws_api/';

// Route starten
app.post('/api/start-optimization', async (req, res) => {
  try {
    const { addresses, startTime, maxVolume, serviceTimeInMinutes, depot } = req.body;

    const payload = {
      apiToken: MRO_API_TOKEN,
      inRequest: {
        additionalOutputRequest: {
          myRouteAppNavigationLaunchUrl: true
        },
        addresses: addresses.map((s, i) => ({
          idNumber: s.id || 1000 + i,
          title: s.kunde,
          address: s.adresse + ', Germany',
          ex: {
            volume: s.paletten,
            serviceTimeInMinutes: serviceTimeInMinutes || 10,
            comments: s.notiz || ''
          }
        })),
        routingParameters: {
          visitClosestFirst: true
        },
        routesConstraints: {
          specificRouteConstraints: [{
            startTime: startTime,
            maxVolume: maxVolume,
            startAt: {
              idNumber: 9001,
              title: 'TAV Depot',
              address: depot || 'Billstraße 228, 20539 Hamburg, Germany'
            },
            endAt: {
              idNumber: 9002,
              title: 'TAV Depot',
              address: depot || 'Billstraße 228, 20539 Hamburg, Germany'
            }
          }]
        }
      }
    };

    const params = new URLSearchParams();
    params.append('json', JSON.stringify(payload));

    const response = await fetch(`${MRO_BASE}?m=routePlanStart`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params.toString()
    });

    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Route abfragen
app.get('/api/check-optimization/:jobToken', async (req, res) => {
  try {
    const { jobToken } = req.params;
    const response = await fetch(
      `${MRO_BASE}?m=routePlanResult&jobToken=${jobToken}&apiToken=${MRO_API_TOKEN}`
    );
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`TAV Routenplanung Server läuft auf Port ${PORT}`));
