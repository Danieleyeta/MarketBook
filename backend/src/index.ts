import express from 'express';
import cors from 'cors';
import * as dotenv from 'dotenv';
import authRoutes from './auth/auth.routes';
import ledgerRoutes from './ledger/ledger.routes';
import creditRoutes from './credit/credit.routes';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/ledger', ledgerRoutes);
app.use('/api/credit', creditRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', environment: process.env.NODE_ENV });
});

app.listen(port, () => {
  console.log(`🚀 MarketBook Backend running on http://localhost:${port}`);
});
