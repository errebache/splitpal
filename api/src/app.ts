import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import authRouter from './routes/auth';
import groupsRouter from './routes/groups';
import expensesRouter from './routes/expenses';
import settlementsRouter from './routes/settlements';
import invitationsRouter from './routes/invitations';
import profileRouter from './routes/profile';

const app = express();

app.use(cors());
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    mongodb: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/groups/:groupId/expenses', expensesRouter);
app.use('/api/groups/:groupId', settlementsRouter);
app.use('/api/invitations', invitationsRouter);
app.use('/api/profile', profileRouter);

export default app;
