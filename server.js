const express = require('express');
const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static('public'));

let reports = [];

app.get('/api/reports', (req, res) => {
  res.json(reports);
});

app.post('/api/reports', (req, res) => {
  const report = { id: Date.now(), ...req.body };
  reports.push(report);
  res.status(201).json(report);
});

app.delete('/api/reports/:id', (req, res) => {
  reports = reports.filter(r => r.id !== Number(req.params.id));
  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Water Watch NZ running at http://localhost:${PORT}`);
});
