import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';

describe('server wiring', () => {
  let app;
  let distDir;

  beforeAll(async () => {
    // Point the frontend fallback at a throwaway build before the app loads.
    distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'budgetbuddy-dist-'));
    fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>BudgetBuddy</title>');
    process.env.FRONTEND_DIST = distDir;
    ({ default: app } = await import('../src/server'));
  });

  afterAll(() => {
    delete process.env.FRONTEND_DIST;
    fs.rmSync(distDir, { recursive: true, force: true });
  });

  it('serves the frontend page for client-side routes', async () => {
    const response = await request(app).get('/dashboard');

    expect(response.status).toBe(200);
    expect(response.text).toContain('<title>BudgetBuddy</title>');
  });

  it('serves the frontend page at the root too', async () => {
    const response = await request(app).get('/');

    expect(response.status).toBe(200);
    expect(response.text).toContain('<title>BudgetBuddy</title>');
  });

  it('rejects a request without a body as invalid, not as a server error', async () => {
    const response = await request(app).post('/api/user');

    expect(response.status).toBe(400);
    expect(response.body.error).toBeDefined();
  });

  it('does not rate limit static assets or the health check', async () => {
    for (let i = 0; i < 20; i += 1) {
      expect((await request(app).get('/index.html')).status).toBe(200);
    }

    expect((await request(app).get('/api/health')).headers.ratelimit).toBeUndefined();
  });

  it('answers unknown API paths with a JSON 404', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: 'Not found.' });
  });

  it('assigns a different id to every new record', async () => {
    const register = (username) => request(app)
      .post('/api/user')
      .send({ username, password: 'password123', email: `${username}@example.com` });

    const [first, second] = await Promise.all([register('idone'), register('idtwo')]);

    expect(first.body.user.id).not.toBe(second.body.user.id);
  });

  it('blocks login after too many failed attempts but not after successful ones', async () => {
    await request(app).post('/api/user').send({ username: 'limited', password: 'password123', email: 'limited@example.com' });

    for (let i = 0; i < 12; i += 1) {
      // Successful logins are skipped by the limiter.
      expect((await request(app).post('/api/user/login').send({ username: 'limited', password: 'password123' })).status).toBe(200);
    }

    for (let i = 0; i < 10; i += 1) {
      expect((await request(app).post('/api/user/login').send({ username: 'limited', password: 'wrong-password' })).status).toBe(401);
    }

    const blocked = await request(app).post('/api/user/login').send({ username: 'limited', password: 'password123' });
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/too many requests/i);
  });
});
