import { Router } from 'express';
import { appendFile } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FEEDBACK_PATH = join(__dirname, '../../feedback.md');

const router = Router();

router.post('/', async (req, res) => {
  try {
    const { message, feedback } = req.body;
    if (!feedback?.trim()) return res.status(400).json({ error: 'feedback required' });

    const date = new Date().toISOString().slice(0, 10);
    const time = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const entry = [
      `## ${date} ${time}`,
      `**Feedback:** ${feedback.trim()}`,
      message?.trim() ? `**Response excerpt:** ${message.trim().slice(0, 300)}${message.length > 300 ? '…' : ''}` : '',
      '',
    ]
      .filter((l) => l !== null)
      .join('\n') + '\n';

    await appendFile(FEEDBACK_PATH, entry, 'utf8');
    res.json({ ok: true });
  } catch (err) {
    console.error('Feedback error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
