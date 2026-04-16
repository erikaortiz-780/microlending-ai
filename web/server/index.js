import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '../.env') });
console.log('GOOGLE_CLIENT_ID loaded:', process.env.GOOGLE_CLIENT_ID ? 'YES' : 'NO - BLANK');

import { createRequire } from 'module';
import express from 'express';
import cors from 'cors';
import session from 'express-session';

const require = createRequire(import.meta.url);
const FileStore = require('session-file-store')(session);
import chatRouter from './chat.js';
import commandRouter from './command.js';
import dashboardRouter from './dashboard.js';
import feedbackRouter from './feedback.js';
import authRouter from './auth.js';
import { getMcpClient } from './mcpClient.js';

const app = express();
const PORT = process.env.SERVER_PORT || 3001;

app.use(cors({ origin: true, credentials: true }));
app.use(express.json());
app.use(session({
  store: new FileStore({ path: join(__dirname, '../sessions'), ttl: 7 * 24 * 60 * 60 }),
  secret: process.env.SESSION_SECRET || 'change-me-in-production',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 },
}));

app.use('/auth', authRouter);
app.use('/api/chat', chatRouter);
app.use('/api/chat/command', commandRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/feedback', feedbackRouter);

if (process.env.NODE_ENV === 'production') {
  const distPath = join(__dirname, '../dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => {
    res.sendFile(join(distPath, 'index.html'));
  });
}

app.listen(PORT, async () => {
  console.log(`Server running on http://localhost:${PORT}`);
  try {
    await getMcpClient();
  } catch (err) {
    console.error('MCP client failed to pre-warm:', err.message);
  }
});
