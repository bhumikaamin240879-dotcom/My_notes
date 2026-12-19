const redis = require('./_redis');

module.exports = async (req, res) => {
  try {
    if (req.method === 'POST') {
      const { id, title, time, subscription } = req.body || {};
      const when = new Date(time).getTime();
      if (!id || !subscription || isNaN(when)) {
        return res.status(400).json({ error: 'Invalid data' });
      }
      await redis.hset('reminders', {
        [id]: { id, title: title || 'Reminder', time: when, subscription }
      });
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      const id = req.query.id;
      if (!id) return res.status(400).json({ error: 'Missing id' });
      await redis.hdel('reminders', String(id));
      return res.status(200).json({ ok: true });
    }

    res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
};
