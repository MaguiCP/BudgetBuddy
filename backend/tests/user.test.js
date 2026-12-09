import request from 'supertest';
import http from 'http';
import jwt from 'jsonwebtoken';

import app from '../src/server';
import { getJwtSecret } from '../src/config/env';
import { findUserByUsername, updateUser } from '../src/repositories/userRepository';
import { findCategoriesByUser } from '../src/repositories/categoryRepository';
import { tokenFrom } from './helpers/auth.js';

describe('User API', () => {
  let server;
  let userToken;
  let adminToken;
  let secondaryUserId;

  const register = (username, extra = {}) => request(server)
    .post('/api/user')
    .send({ username, password: `${username}-password`, email: `${username}@example.com`, ...extra });

  const login = async (username, password = `${username}-password`) => {
    const response = await request(server).post('/api/user/login').send({ username, password });
    return tokenFrom(response);
  };

  beforeAll(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(resolve));

    expect((await register('testuser')).status).toBe(201);
    userToken = await login('testuser');

    // There is no public way to become admin, so promote the account directly.
    expect((await register('adminuser')).status).toBe(201);
    updateUser(findUserByUsername('adminuser').id, { role: 'admin' });
    adminToken = await login('adminuser');
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  describe('registration', () => {
    it('registers a new regular user without exposing the password', async () => {
      const response = await register('testuserregister');

      expect(response.status).toBe(201);
      expect(response.body.message).toBe('User registered successfully!');
      expect(response.body.user).toEqual(expect.objectContaining({
        username: 'testuserregister',
        email: 'testuserregister@example.com',
        role: 'user',
      }));
      expect(response.body.user.password).toBeUndefined();

      secondaryUserId = response.body.user.id;
    });

    it('rejects a role sent by the client', async () => {
      const response = await register('wannabeadmin', { role: 'admin' });

      expect(response.status).toBe(400);
      expect(findUserByUsername('wannabeadmin')).toBeUndefined();
    });

    it('rejects duplicate usernames', async () => {
      const response = await register('testuser');

      expect(response.status).toBe(409);
      expect(response.body.error).toBe('Username already exists.');
    });

    it('rejects invalid registration data', async () => {
      const response = await request(server)
        .post('/api/user')
        .send({ username: '', password: '', email: 'invalid-email' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('login', () => {
    it('returns a token for valid credentials', async () => {
      const response = await request(server)
        .post('/api/user/login')
        .send({ username: 'testuser', password: 'testuser-password' });

      expect(response.status).toBe(200);
      expect(tokenFrom(response)).toBeDefined();
    });

    it('rejects an unknown username', async () => {
      const response = await request(server)
        .post('/api/user/login')
        .send({ username: 'unknownuser', password: 'testpassword' });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid credentials.');
    });

    it('rejects an incorrect password', async () => {
      const response = await request(server)
        .post('/api/user/login')
        .send({ username: 'testuser', password: 'wrongpassword' });

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid credentials.');
    });

    it('rejects invalid login data', async () => {
      const response = await request(server)
        .post('/api/user/login')
        .send({ username: '', password: '' });

      expect(response.status).toBe(400);
      expect(response.body.error).toBeDefined();
    });
  });

  describe('authentication', () => {
    it('rejects requests without a token', async () => {
      expect((await request(server).get('/api/user')).status).toBe(401);
      expect((await request(server).put(`/api/user/${secondaryUserId}`).send({ email: 'x@example.com' })).status).toBe(401);
      expect((await request(server).delete('/api/user/999999')).status).toBe(401);
    });

    it('rejects a token signed with another secret', async () => {
      const forged = jwt.sign({ id: 1, username: 'testuser', role: 'admin' }, 'not-the-real-secret');

      const response = await request(server).get('/api/user/me').set('Authorization', `Bearer ${forged}`);

      expect(response.status).toBe(401);
    });

    it('rejects a valid token whose account no longer exists', async () => {
      const ghostToken = jwt.sign({ id: 123456, username: 'ghost', role: 'user' }, getJwtSecret(), { expiresIn: '1h' });

      const response = await request(server).get('/api/user/me').set('Authorization', `Bearer ${ghostToken}`);

      expect(response.status).toBe(401);
    });

    it('uses the stored role, not the role written in the token', async () => {
      const user = findUserByUsername('testuser');
      const tamperedRoleToken = jwt.sign({ id: user.id, username: user.username, role: 'admin' }, getJwtSecret(), { expiresIn: '1h' });

      const response = await request(server).get('/api/user').set('Authorization', `Bearer ${tamperedRoleToken}`);

      expect(response.status).toBe(403);
    });
  });

  describe('user management by a regular user', () => {
    it.each([
      ['list users', () => request(server).get('/api/user')],
      ['read another user', (id) => request(server).get(`/api/user/${id}`)],
      ['update another user', (id) => request(server).put(`/api/user/${id}`).send({ role: 'admin' })],
      ['delete another user', (id) => request(server).delete(`/api/user/${id}`)],
    ])('cannot %s', async (_, makeRequest) => {
      const response = await makeRequest(secondaryUserId).set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error).toBe('Admin access required.');
    });
  });

  describe('user management by an admin', () => {
    const asAdmin = (req) => req.set('Authorization', `Bearer ${adminToken}`);

    it('lists all users without passwords', async () => {
      const response = await asAdmin(request(server).get('/api/user'));

      expect(response.status).toBe(200);
      expect(response.body.length).toBeGreaterThanOrEqual(3);
      response.body.forEach((user) => expect(user.password).toBeUndefined());
    });

    it('gets user details', async () => {
      const response = await asAdmin(request(server).get(`/api/user/${secondaryUserId}`));

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual(expect.objectContaining({ id: secondaryUserId, username: 'testuserregister' }));
      expect(response.body.user.password).toBeUndefined();
    });

    it('rejects an invalid or unknown user id', async () => {
      expect((await asAdmin(request(server).get('/api/user/invalid-id'))).status).toBe(400);

      const notFound = await asAdmin(request(server).get('/api/user/999999'));
      expect(notFound.status).toBe(404);
      expect(notFound.body.error).toBe('User not found.');
    });

    it('updates user details', async () => {
      const response = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`))
        .send({ username: 'updateduser', email: 'updated@example.com', role: 'user' });

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('User updated successfully!');
      expect(response.body.user).toEqual(expect.objectContaining({ id: secondaryUserId, username: 'updateduser', email: 'updated@example.com' }));
      expect(response.body.user.password).toBeUndefined();
    });

    it('updates the user password', async () => {
      const response = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`)).send({ password: 'newpassword' });

      expect(response.status).toBe(200);
      expect(await login('updateduser', 'newpassword')).toBeDefined();
    });

    it('validates the update payload', async () => {
      const unknownField = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`)).send({ id: 1 });
      const invalidRole = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`)).send({ role: 'superuser' });
      const empty = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`)).send({});

      expect(unknownField.status).toBe(400);
      expect(invalidRole.status).toBe(400);
      expect(empty.status).toBe(400);
    });

    it('rejects renaming a user to an existing username', async () => {
      const response = await asAdmin(request(server).put(`/api/user/${secondaryUserId}`)).send({ username: 'testuser' });

      expect(response.status).toBe(409);
      expect(response.body.error).toBe('Username already exists.');
    });

    it('rejects updating an invalid or unknown user', async () => {
      expect((await asAdmin(request(server).put('/api/user/invalid-id')).send({ email: 'a@example.com' })).status).toBe(400);

      const notFound = await asAdmin(request(server).put('/api/user/999999')).send({ email: 'a@example.com' });
      expect(notFound.status).toBe(404);
      expect(notFound.body.error).toBe('User not found.');
    });

    it('deletes a user and their data, and their token then stops working', async () => {
      const deletedUserToken = await login('updateduser', 'newpassword');
      const created = await request(server).post('/api/category')
        .set('Authorization', `Bearer ${deletedUserToken}`)
        .send({ name: 'Groceries', type: 'expense' });
      expect(created.status).toBe(201);

      const response = await asAdmin(request(server).delete(`/api/user/${secondaryUserId}`));
      expect(response.status).toBe(200);
      expect(response.body.message).toBe('User deleted successfully!');

      const afterDelete = await request(server).get('/api/user/me').set('Authorization', `Bearer ${deletedUserToken}`);
      expect(afterDelete.status).toBe(401);
      expect(findCategoriesByUser(secondaryUserId)).toEqual([]);
    });

    it('rejects deleting an invalid or unknown user', async () => {
      expect((await asAdmin(request(server).delete('/api/user/invalid-id'))).status).toBe(400);

      const notFound = await asAdmin(request(server).delete(`/api/user/${secondaryUserId}`));
      expect(notFound.status).toBe(404);
      expect(notFound.body.error).toBe('User not found.');
    });
  });
});
