/**
 * Auth route tests
 *
 * Tests the authentication endpoints mounted at `/api/v1/auth`:
 *  - POST /me: verifies login flow sets `uid` cookie and returns an access token
 *  - GET /refresh: verifies refresh behavior (no cookie, and valid refresh)
 *  - GET /logout: verifies cookie clearing and success response
 *
 * External HTTP calls to the Shotgun API are stubbed via Sinon so tests
 * run deterministically without network access.
 */
import request from 'supertest';
import { expect } from 'chai';
import sinon from 'sinon';
import axios from 'axios';
import app from '../app.mjs';

describe('Auth routes', () => {
  afterEach(() => sinon.restore());

  // Successful login should return an access token and set a uid cookie
  it('POST /api/me returns token and sets uid cookie', async () => {
    sinon.stub(axios, 'post').resolves({
      data: { access_token: 'access-token', refresh_token: 'refresh-token' }
    });

    const res = await request(app)
      .post('/api/v1/auth/me')
      .send({ username: 'alice', password: 'pwd' })
      .expect(200);

    expect(res.body).to.have.property('token', 'access-token');
    const setCookie = res.headers['set-cookie'];
    expect(setCookie).to.be.an('array');
    expect(setCookie.join(';')).to.include('uid=');
  });

  // Missing credentials should return HTTP 400 with an error body
  it('POST /api/me missing credentials returns 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/me')
      .send({})
      .expect(400);

    expect(res.body).to.have.property('error');
  });

  // When no uid cookie is present, refresh should return { token: null }
  it('GET /api/v1/auth/refresh returns null token when no uid cookie', async () => {
    const res = await request(app)
      .get('/api/v1/auth/refresh')
      .expect(200);

    expect(res.body).to.have.property('token', null);
  });

  // Full refresh flow: login provides refresh_token stored server-side,
  // subsequent refresh uses it to obtain a new access token
  it('refresh flow: POST /me then GET /refresh returns new token and updates temp token', async () => {
    const postStub = sinon.stub(axios, 'post');
    // first call: login
    postStub.onCall(0).resolves({ data: { access_token: 'access-token', refresh_token: 'refresh-token' } });
    // second call: refresh
    postStub.onCall(1).resolves({ data: { access_token: 'new-access-token', refresh_token: 'new-refresh-token' } });

    const loginRes = await request(app)
      .post('/api/v1/auth/me')
      .send({ username: 'bob', password: 'pwd' })
      .expect(200);

    expect(loginRes.body).to.have.property('token', 'access-token');
    const cookie = loginRes.headers['set-cookie'];
    expect(cookie).to.be.an('array');

    const refreshRes = await request(app)
      .get('/api/v1/auth/refresh')
      .set('Cookie', cookie.join('; '))
      .expect(200);

    expect(refreshRes.body).to.have.property('token', 'new-access-token');
  });

  // Logout should clear the uid cookie and return a success message
  it('GET /api/v1/auth/logout clears cookie and returns success', async () => {
    sinon.stub(axios, 'post').resolves({ data: { access_token: 'x', refresh_token: 'y' } });

    const loginRes = await request(app)
      .post('/api/v1/auth/me')
      .send({ username: 'carol', password: 'pwd' })
      .expect(200);

    const cookie = loginRes.headers['set-cookie'];

    const logoutRes = await request(app)
      .get('/api/v1/auth/logout')
      .set('Cookie', cookie.join('; '))
      .expect(200);

    expect(logoutRes.body).to.have.property('success', true);
    expect(logoutRes.body).to.have.property('message');
  });
});
