const express = require('express');
const webpush = require('web-push');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const VAPID_FILE = path.join(__dirname, 'vapid.json');
const DATA_FILE = path.join(__dirname, 'reminders.json');

// VAPID keys: from env vars, else a saved file, else generate once
let vapid;
if (process.env.VAPID_PUBLIC && process.env.VAPID_PRIVATE) {
  vapid = { publicKey: process.env.VAPID_PUBLIC, privateKey: process.env.VAPID_PRIVATE };
} else if (fs.existsSync(VAPID_FILE)) {
  vapid = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8'));
} else {
  vapid = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_FILE, JSON.stringify(vapid));
}
webpush.setVapidDetails('mailto:you@example.com', vapid.publicKey, vapid.privateKey);

let reminders = fs.existsSync(DATA_FILE) ? JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')) : [];
const save = () => fs.writeFileSync(DATA_FILE, JSON.stringify(reminders));

app.get('/api/vapid-public-key', (req, res) => res.json({ key: vapid.publicKey }));

app.post('/api/reminders', (req, res) => {
  const { id, title, time, subscription } = req.body || {};
  const when = new Date(time).getTime();
  if (!id || !subscription || isNaN(when)) return res.status(400).json({ error: 'Invalid data' });
  reminders = reminders.filter(r => r.id !== id);
  reminders.push({ id, title: title || 'Reminder', time: when, subscription });
  save();
  res.json({ ok: true });
});

app.delete('/api/reminders/:id', (req, res) => {
  reminders = reminders.filter(r => r.id !== req.params.id);
  save();
  res.json({ ok: true });
});

// Check every 5 seconds and send due reminders
setInterval(async () => {
  const now = Date.now();
  const due = reminders.filter(r => now >= r.time);
  if (!due.length) return;
  reminders = reminders.filter(r => now < r.time);
  save();
  for (const r of due) {
    try {
      await webpush.sendNotification(
        r.subscription,
        JSON.stringify({ title: '⏰ My Notes App', body: r.title, id: r.id })
      );
    } catch (e) {
      console.error('Push failed:', e.statusCode || e.message);
    }
  }
}, 5000);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Running on http://localhost:' + PORT));
