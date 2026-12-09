import { describe, it, expect, afterAll } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Point the app at a throwaway SQLite file for this test run, before any
// module that opens the database is imported.
const tmpDbPath = path.join(os.tmpdir(), `command-centre-test-${Date.now()}.sqlite3`);
process.env.DATABASE_PATH = tmpDbPath;

const { runMigrations } = await import('../src/db/connection.js');
const { createApp } = await import('../src/app.js');
const supertestModule = await import('supertest');
const request = supertestModule.default;

runMigrations();
const app = createApp();

afterAll(() => {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    const file = tmpDbPath + suffix;
    if (fs.existsSync(file)) fs.rmSync(file);
  }
});

describe('health check', () => {
  it('responds with ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});

describe('targets', () => {
  it('creates and reads back a monthly target', async () => {
    const put = await request(app)
      .put('/api/targets/2027-01')
      .send({ mrr_target: 1000, gp_target: 5000, new_customers_target: 1, meetings_target: 8 });
    expect(put.status).toBe(200);
    expect(put.body.mrr_target).toBe(1000);

    const get = await request(app).get('/api/targets/2027-01');
    expect(get.status).toBe(200);
    expect(get.body.gp_target).toBe(5000);
  });

  it('rejects invalid target data', async () => {
    const res = await request(app).put('/api/targets/2027-02').send({ mrr_target: -5 });
    expect(res.status).toBe(400);
  });
});

describe('prospects', () => {
  let prospectId: number;

  it('creates a prospect', async () => {
    const res = await request(app).post('/api/prospects').send({
      organisation_name: 'Acme Testing Ltd',
      stage: 'Identified',
      sector: 'Commercial SME',
    });
    expect(res.status).toBe(201);
    expect(res.body.organisation_name).toBe('Acme Testing Ltd');
    prospectId = res.body.id;
  });

  it('rejects a prospect with no organisation name', async () => {
    const res = await request(app).post('/api/prospects').send({ stage: 'Identified' });
    expect(res.status).toBe(400);
  });

  it('lists active prospects and finds the new one', async () => {
    const res = await request(app).get('/api/prospects');
    expect(res.status).toBe(200);
    expect(res.body.some((p: any) => p.id === prospectId)).toBe(true);
  });

  it('updates a prospect', async () => {
    const res = await request(app)
      .put(`/api/prospects/${prospectId}`)
      .send({ stage: 'Meeting booked', next_action: 'Send agenda' });
    expect(res.status).toBe(200);
    expect(res.body.stage).toBe('Meeting booked');
  });

  it('archives a prospect so it no longer appears in the active list', async () => {
    const archive = await request(app)
      .patch(`/api/prospects/${prospectId}/archive`)
      .send({ archived: true });
    expect(archive.status).toBe(200);
    expect(archive.body.is_archived).toBe(1);

    const active = await request(app).get('/api/prospects');
    expect(active.body.some((p: any) => p.id === prospectId)).toBe(false);

    const archived = await request(app).get('/api/prospects?archived=true');
    expect(archived.body.some((p: any) => p.id === prospectId)).toBe(true);
  });
});

describe('opportunities', () => {
  let opportunityId: number;

  it('creates an opportunity', async () => {
    const res = await request(app).post('/api/opportunities').send({
      organisation_name: 'Acme Testing Ltd',
      service: 'Managed IT support',
      estimated_contract_value: 5000,
      estimated_mrr: 400,
      estimated_gp: 2000,
      stage: 'Qualified opportunity',
    });
    expect(res.status).toBe(201);
    opportunityId = res.body.id;
  });

  it('marks an opportunity as won', async () => {
    const res = await request(app)
      .put(`/api/opportunities/${opportunityId}`)
      .send({ stage: 'Won', outcome: 'Won', expected_close_date: '2027-01-15' });
    expect(res.status).toBe(200);
    expect(res.body.outcome).toBe('Won');
  });

  it('reflects won opportunity in the dashboard figures for that month', async () => {
    const res = await request(app).get('/api/dashboard?month=2027-01');
    expect(res.status).toBe(200);
    expect(res.body.actuals.mrr).toBeGreaterThanOrEqual(400);
    expect(res.body.actuals.newCustomers).toBeGreaterThanOrEqual(1);
  });
});

describe('activities', () => {
  it('logs an activity', async () => {
    const res = await request(app).post('/api/activities').send({
      activity_type: 'Call',
      activity_date: '2027-01-10',
      notes: 'Test call',
    });
    expect(res.status).toBe(201);
    expect(res.body.activity_type).toBe('Call');
  });

  it('rejects an activity with no type', async () => {
    const res = await request(app).post('/api/activities').send({ activity_date: '2027-01-10' });
    expect(res.status).toBe(400);
  });
});

describe('sample data', () => {
  it('reports sample data status and clears it', async () => {
    await request(app).post('/api/prospects').send({
      organisation_name: '[SAMPLE] Should be removed',
      stage: 'Identified',
    });
    // Mark it as sample directly since the API never sets is_sample itself
    // (only the seed script does) - simulate seeded sample data here.
    const { db } = await import('../src/db/connection.js');
    db.prepare("UPDATE prospects SET is_sample = 1 WHERE organisation_name = '[SAMPLE] Should be removed'").run();

    const status = await request(app).get('/api/sample-data/status');
    expect(status.body.hasSampleData).toBe(true);

    const clear = await request(app).post('/api/sample-data/clear');
    expect(clear.status).toBe(200);

    const statusAfter = await request(app).get('/api/sample-data/status');
    expect(statusAfter.body.hasSampleData).toBe(false);
  });
});
