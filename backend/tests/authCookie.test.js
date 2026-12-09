import request from 'supertest';
import http from 'http';
import jwt from 'jsonwebtoken';

import app from '../src/server';
import { AUTH_COOKIE, readCookie } from '../src/config/authCookie.js';
import { promoteToAdmin } from '../src/services/userService.js';
import { tokenFrom } from './helpers/auth.js';

describe('login cookie', () => {
  let server;

  const register = (username) => request(server).post('/api/user')
    .send({ username, password: `${username}-password`, email: `${username}@example.com` });
  const login = (username) => request(server).post('/api/user/login')
    .send({ username, password: `${username}-password` });
  const authCookie = (response) => response.headers['set-cookie'].find((value) => value.startsWith(`${AUTH_COOKIE}=`));

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await register('cookieuser');
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('puts the token in an httpOnly, SameSite=Strict cookie and not in the body', async () => {
    const response = await login('cookieuser');

    expect(response.status).toBe(200);
    expect(response.body.token).toBeUndefined();
    expect(response.body.user).toEqual(expect.objectContaining({ username: 'cookieuser', role: 'user' }));
    expect(response.body.user.password).toBeUndefined();

    const cookie = authCookie(response);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Strict/);
    expect(cookie).toMatch(/Path=\/api/);
    expect(cookie).toMatch(/Max-Age=3600/);
    expect(cookie).not.toMatch(/Secure/); // plain HTTP outside production
  });

  it('signs the token with HS256 for one hour', async () => {
    const token = tokenFrom(await login('cookieuser'));
    const decoded = jwt.decode(token, { complete: true });

    expect(decoded.header.alg).toBe('HS256');
    expect(decoded.payload.exp - decoded.payload.iat).toBe(3600);
  });

  it('marks the cookie Secure in production', async () => {
    const previous = process.env.NODE_ENV;
    const previousSecret = process.env.JWT_SECRET;
    process.env.NODE_ENV = 'production';
    process.env.JWT_SECRET = 'x'.repeat(40);
    try {
      expect(authCookie(await login('cookieuser'))).toMatch(/Secure/);
    } finally {
      process.env.NODE_ENV = previous;
      process.env.JWT_SECRET = previousSecret;
    }
  });

  it('authenticates with the cookie alone', async () => {
    const agent = request.agent(server);
    await agent.post('/api/user/login').send({ username: 'cookieuser', password: 'cookieuser-password' });

    const response = await agent.get('/api/user/me');

    expect(response.status).toBe(200);
    expect(response.body.user.username).toBe('cookieuser');
  });

  it('still accepts an Authorization: Bearer header', async () => {
    const token = tokenFrom(await login('cookieuser'));

    const response = await request(server).get('/api/user/me').set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
  });

  it('rejects a cookie with an invalid token', async () => {
    const response = await request(server).get('/api/user/me').set('Cookie', `${AUTH_COOKIE}=not-a-token`);

    expect(response.status).toBe(401);
  });

  it('logs out by clearing the cookie, even without a session', async () => {
    const agent = request.agent(server);
    await agent.post('/api/user/login').send({ username: 'cookieuser', password: 'cookieuser-password' });

    const logout = await agent.post('/api/user/logout');
    expect(logout.status).toBe(200);
    expect(authCookie(logout)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get('/api/user/me')).status).toBe(401);

    expect((await request(server).post('/api/user/logout')).status).toBe(200);
  });

  it('gives a new cookie when the profile changes', async () => {
    await register('cookierename');
    const agent = request.agent(server);
    await agent.post('/api/user/login').send({ username: 'cookierename', password: 'cookierename-password' });

    const update = await agent.put('/api/user/me').send({ username: 'cookierenamed', email: 'renamed@example.com' });

    expect(update.status).toBe(200);
    expect(update.body.token).toBeUndefined();
    expect(jwt.decode(tokenFrom(update)).username).toBe('cookierenamed');
    expect((await agent.get('/api/user/me')).body.user.username).toBe('cookierenamed');
  });

  it('lets the dev frontend send cookies (CORS credentials)', async () => {
    const response = await request(server).get('/api/health').set('Origin', 'http://localhost:5173');

    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(response.headers['access-control-allow-credentials']).toBe('true');
  });
});

describe('readCookie', () => {
  const withCookie = (cookie) => ({ headers: cookie === undefined ? {} : { cookie } });

  it('finds one cookie among several and decodes it', () => {
    expect(readCookie(withCookie('a=1; budgetbuddy_token=x%20y; b=2'), AUTH_COOKIE)).toBe('x y');
  });

  it('returns undefined when the cookie is missing or broken', () => {
    expect(readCookie(withCookie(undefined), AUTH_COOKIE)).toBeUndefined();
    expect(readCookie(withCookie('a=1; novalue'), AUTH_COOKIE)).toBeUndefined();
    expect(readCookie(withCookie('budgetbuddy_token=%E0%A4%A'), AUTH_COOKIE)).toBeUndefined();
  });
});

describe('promoteToAdmin (npm run create-admin)', () => {
  let server;

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));
    await request(server).post('/api/user')
      .send({ username: 'futureadmin', password: 'futureadmin-password', email: 'future@example.com' });
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('makes an existing user an admin, ignoring case and spaces', async () => {
    const result = promoteToAdmin('  FutureAdmin ');

    expect(result.changed).toBe(true);
    expect(result.user).toEqual(expect.objectContaining({ username: 'futureadmin', role: 'admin' }));
    expect(result.user.password).toBeUndefined();

    const token = tokenFrom(await request(server).post('/api/user/login')
      .send({ username: 'futureadmin', password: 'futureadmin-password' }));
    expect((await request(server).get('/api/user').set('Authorization', `Bearer ${token}`)).status).toBe(200);
  });

  it('says so when the user is already an admin', () => {
    expect(promoteToAdmin('futureadmin').changed).toBe(false);
  });

  it('fails for an unknown or missing username', () => {
    expect(() => promoteToAdmin('nobody-here')).toThrow('not found');
    expect(() => promoteToAdmin(undefined)).toThrow('not found');
  });
});
