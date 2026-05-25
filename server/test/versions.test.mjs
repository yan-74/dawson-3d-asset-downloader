/**
 * Versions route tests
 *
 * Related coverage:
 *  - Auth/refresh/login flows in test/auth.test.mjs
 *  - API middleware auth gate in test/apiAuth.test.mjs
 *  - Project download zip behavior in test/projects.test.mjs
 */
import request from 'supertest';
import { expect } from 'chai';
import sinon from 'sinon';
import axios from 'axios';
import app from '../app.mjs';

describe('Versions routes', () => {
  afterEach(() => sinon.restore());

  // Happy-path mapping should exclude versions without sg_uploaded_movie.
  it('POST /api/v1/versions/:projectId maps versions with movies', async () => {
    sinon.stub(axios, 'post').resolves({
      data: {
        data: [
          {
            id: 1,
            attributes: {
              code: 'V001',
              sg_uploaded_movie: { id: 100, name: 'clip.mov', url: 'https://bucket.amazonaws.com/clip.mov' },
              image: 'thumb.png'
            },
            relationships: {
              user: { data: { name: 'Student' } },
              playlists: { data: [{ name: 'PL1' }] },
              tags: { data: [{ name: 'TagA' }] }
            }
          },
          {
            id: 2,
            attributes: {
              code: 'V002',
              sg_uploaded_movie: null
            },
            relationships: {}
          }
        ]
      }
    });

    const res = await request(app)
      .post('/api/v1/versions/42')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(res.body).to.have.property('count', 1);
    expect(res.body).to.have.property('data');
    expect(res.body.data[0]).to.include({
      id: 1,
      name: 'V001',
      filename: 'clip.mov',
      url: 'https://bucket.amazonaws.com/clip.mov',
      attachmentId: 100,
      student: 'Student'
    });
  });

  // sgRequest errors should return a server error response.
  it('POST /api/v1/versions/:projectId returns 500 on sgRequest error', async () => {
    sinon.stub(axios, 'post').rejects(new Error('sg down'));

    const res = await request(app)
      .post('/api/v1/versions/7')
      .set('Authorization', 'Bearer token')
      .expect(500);

    expect(res.body).to.have.property('error', 'Failed to fetch versions');
  });
});
