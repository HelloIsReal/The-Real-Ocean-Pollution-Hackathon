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

// Verify: increment or decrement the verifyCount on a report
app.post('/api/reports/:id/verify', (req, res) => {
  const report = reports.find(r => r.id === Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const delta = req.body.delta === -1 ? -1 : 1;
  report.verifyCount = Math.max(0, (report.verifyCount || 0) + delta);
  res.json({ verifyCount: report.verifyCount });
});

// Comments: add a comment to a report
app.post('/api/reports/:id/comments', (req, res) => {
  const report = reports.find(r => r.id === Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'Report not found' });

  const text = (req.body.text || '').trim();
  if (!text) return res.status(400).json({ error: 'Comment text is required' });

  if (!report.comments) report.comments = [];
  const comment = { id: Date.now(), text };
  report.comments.push(comment);
  res.status(201).json(comment);
});

// Resolve: track how many people have marked a report as cleaned up
// Becomes resolved once 5 people have confirmed it
const RESOLVE_THRESHOLD = 5;

app.post('/api/reports/:id/resolve', (req, res) => {
  const report = reports.find(r => r.id === Number(req.params.id));
  if (!report) return res.status(404).json({ error: 'Report not found' });

  if (report.resolved) return res.json({ resolveCount: report.resolveCount, resolved: true });

  report.resolveCount = (report.resolveCount || 0) + 1;
  if (report.resolveCount >= RESOLVE_THRESHOLD) {
    report.resolved = true;
  }

  res.json({ resolveCount: report.resolveCount, resolved: report.resolved || false });
});

app.listen(PORT, () => {
  console.log(`Water Watch NZ running at http://localhost:${PORT}`);
});
