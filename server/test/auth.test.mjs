import request from 'supertest';
import { expect } from 'chai';
import sinon from 'sinon';
import axios from 'axios';
import app from '../app.mjs';

describe('Auth routes', () => {
  afterEach(() => sinon.restore());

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

  it('POST /api/me missing credentials returns 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/me')
      .send({})
      .expect(400);

    expect(res.body).to.have.property('error');
  });
});
