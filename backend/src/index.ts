import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../.env') });

import authRoutes from './routes/auth';
import userRoutes from './routes/user';
import plansRoutes from './routes/plans';
import progressRoutes from './routes/progress';
import { initDatabase } from './database/db';

const app = express();
const PORT = process.env.PORT || 3001;

initDatabase();

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/user', userRoutes);
app.use('/api/plans', plansRoutes);
app.use('/api/progress', progressRoutes);

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'NutriTrack API is running' });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`\n🌱 NutriTrack API  →  http://localhost:${PORT}`);
  const groqKey = process.env.GROQ_API_KEY;
  console.log(`🔑 Groq AI: ${groqKey && groqKey !== 'your-groq-api-key-here' ? 'Configured ✅' : 'Not set — using smart fallback 🤖'}\n`);
});

export default app;
