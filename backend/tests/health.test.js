import request from 'supertest';
import app from '../src/server';

describe('GET /api/health', () => {
  it('reports that the API is up without authentication', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });
});
