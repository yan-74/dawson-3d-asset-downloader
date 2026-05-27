/**
 * Projects route tests
 *
 * Related coverage:
 *  - Auth/refresh/login flows in test/auth.test.mjs
 *  - API middleware auth gate in test/apiAuth.test.mjs
 */
import request from 'supertest';
import { expect } from 'chai';
import sinon from 'sinon';
import { PassThrough } from 'node:stream';
import axios from 'axios';
import app from '../app.mjs';

describe('Projects routes', () => {
  afterEach(() => sinon.restore());

  // Mirrors the happy-path listing used by the UI; see auth tests for token flow.
  it('POST /api/v1/projects returns projects list', async () => {
    const postStub = sinon.stub(axios, 'post').resolves({
      data: { data: [{ id: 1, name: 'P1' }] }
    });

    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(res.body).to.deep.equal({ data: [{ id: 1, name: 'P1' }] });
    expect(postStub.calledOnce).to.be.true;
  });

  // Keep failure behavior explicit so frontend can handle it deterministically.
  it('POST /api/v1/projects returns 500 on sgRequest error', async () => {
    sinon.stub(axios, 'post').rejects(new Error('sg down'));

    const res = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', 'Bearer token')
      .expect(500);

    expect(res.body).to.have.property('error', 'Failed to fetch projects');
  });

  // If ShotGrid returns no versions/attachments, download should 404.
  it('POST /api/v1/projects/:projectId/download returns 404 when no files', async () => {
    const postStub = sinon.stub(axios, 'post');
    postStub.onCall(0).resolves({ data: { data: [] } });
    postStub.onCall(1).resolves({ data: { data: [] } });

    const res = await request(app)
      .post('/api/v1/projects/42/download')
      .set('Authorization', 'Bearer token')
      .send({ projectName: 'EmptyProject' })
      .expect(404);

    expect(res.body).to.have.property('error', 'No downloadable files found for this project');
  });

  // sgRequest errors during download should return a server error response.
  it('POST /api/v1/projects/:projectId/download returns 500 on sgRequest error', async () => {
    sinon.stub(axios, 'post').rejects(new Error('sg down'));

    const res = await request(app)
      .post('/api/v1/projects/7/download')
      .set('Authorization', 'Bearer token')
      .send({ projectName: 'Proj' })
      .expect(500);

    expect(res.body).to.have.property('error', 'Failed to download projects');
  });

  // Successful download should set zip headers and only fetch AWS-hosted files.
  it('POST /api/v1/projects/:projectId/download returns zip and skips non-aws urls', async () => {
    const postStub = sinon.stub(axios, 'post');
    postStub.onCall(0).resolves({
      data: {
        data: [
          {
            id: 10,
            attributes: {
              sg_uploaded_movie: {
                id: 900,
                name: 'clip.mov',
                url: 'https://bucket.amazonaws.com/clip.mov'
              }
            },
            relationships: {
              user: { data: { name: 'Student' } },
              tags: { data: [{ name: 'TagA' }] }
            }
          }
        ]
      }
    });
    postStub.onCall(1).resolves({
      data: {
        data: [
          {
            id: 900,
            attributes: {
              filename: 'covered.png',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/covered.png' }
            }
          },
          {
            id: 901,
            attributes: {
              filename: 'extra.png',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/extra.png' }
            }
          },
          {
            id: 902,
            attributes: {
              filename: 'skip.png',
              content_type: 'image/png',
              this_file: { url: 'https://example.com/skip.png' }
            }
          }
        ]
      }
    });

    const getStub = sinon.stub(axios, 'get').callsFake(async () => {
      const stream = new PassThrough();
      stream.end('data');
      return { data: stream };
    });

    const res = await request(app)
      .post('/api/v1/projects/1/download')
      .set('Authorization', 'Bearer token')
      .send({ projectName: 'ProjectOne' })
      .expect(200);

    expect(res.headers['content-type']).to.include('application/zip');
    expect(res.headers['content-disposition']).to.include('ProjectOne.zip');
    expect(getStub.callCount).to.equal(2);
  });
});
