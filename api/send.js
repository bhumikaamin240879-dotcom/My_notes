const webpush = require('web-push');
const redis = require('./_redis');

// Called every minute by cron-job.org:
// https://YOUR-APP.vercel.app/api/send?key=YOUR_CRON_SECRET
module.exports = async (req, res) => {
  if (!process.env.CRON_SECRET || req.query.key !== process.env.CRON_SECRET) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    webpush.setVapidDetails(
      'mailto:you@example.com',
      process.env.VAPID_PUBLIC,
      process.env.VAPID_PRIVATE
    );

    const all = (await redis.hgetall('reminders')) || {};
    const now = Date.now();
    let checked = 0, sent = 0;

    for (const [id, r] of Object.entries(all)) {
      checked++;
      if (now < r.time) continue;

      await redis.hdel('reminders', id); // remove first so it is never sent twice
      try {
        await webpush.sendNotification(
          r.subscription,
          JSON.stringify({ title: '⏰ My Notes App', body: r.title, id })
        );
        sent++;
      } catch (e) {
        console.error('Push failed', e.statusCode || e.message);
      }
    }

    res.status(200).json({ checked, sent });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
};
