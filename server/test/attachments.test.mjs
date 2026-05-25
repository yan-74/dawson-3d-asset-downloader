/**
 * Attachments route tests
 *
 * Related coverage:
 *  - Auth/refresh/login flows in test/auth.test.mjs
 *  - API middleware auth gate in test/apiAuth.test.mjs
 *  - Project download zip behavior in test/projects.test.mjs
 */
import request from 'supertest';
import { expect } from 'chai';
import sinon from 'sinon';
import { PassThrough } from 'node:stream';
import axios from 'axios';
import app from '../app.mjs';

describe('Attachments routes', () => {
  afterEach(() => sinon.restore());

  // Missing url should fail fast with a 400 and error body.
  it('GET /api/v1/attachments/download returns 400 when url missing', async () => {
    const res = await request(app)
      .get('/api/v1/attachments/download')
      .expect(400);

    expect(res.body).to.have.property('error', 'Missing url query parameter');
  });

  // Invalid url should be rejected before any upstream requests.
  it('GET /api/v1/attachments/download returns 400 on invalid url', async () => {
    const res = await request(app)
      .get('/api/v1/attachments/download')
      .query({ url: 'not-a-url' })
      .expect(400);

    expect(res.body).to.have.property('error', 'Invalid url');
  });

  // Non-AWS urls should be blocked to avoid proxying arbitrary hosts.
  it('GET /api/v1/attachments/download rejects non-aws hosts', async () => {
    const res = await request(app)
      .get('/api/v1/attachments/download')
      .query({ url: 'https://example.com/file.png' })
      .expect(400);

    expect(res.body).to.have.property('error', 'Only S3 urls are allowed');
  });

  // Successful download should pipe upstream stream and set headers.
  it('GET /api/v1/attachments/download streams file from aws url', async () => {
    const stream = new PassThrough();
    stream.end('data');

    sinon.stub(axios, 'get').resolves({
      data: stream,
      headers: { 'content-type': 'image/png' }
    });

    const res = await request(app)
      .get('/api/v1/attachments/download')
      .query({ url: 'https://bucket.amazonaws.com/file.png', filename: 'file.png' })
      .expect(200);

    expect(res.headers['content-type']).to.include('image/png');
    expect(res.headers['content-disposition']).to.include('file.png');
  });

  // Upstream failures should surface as a 502 with a clear error message.
  it('GET /api/v1/attachments/download returns 502 on upstream error', async () => {
    sinon.stub(axios, 'get').rejects(new Error('network'));

    const res = await request(app)
      .get('/api/v1/attachments/download')
      .query({ url: 'https://bucket.amazonaws.com/file.png' })
      .expect(502);

    expect(res.body).to.have.property('error', 'Failed to download file');
  });

  // Zip endpoint should require a non-empty files array.
  it('POST /api/v1/attachments/download/zip returns 400 when files missing', async () => {
    const res = await request(app)
      .post('/api/v1/attachments/download/zip')
      .set('Authorization', 'Bearer token')
      .send({ files: [] })
      .expect(400);

    expect(res.body).to.have.property('error', 'No files provided');
  });

  // Zip endpoint should set headers and only fetch AWS-hosted files.
  it('POST /api/v1/attachments/download/zip returns zip and skips non-aws urls', async () => {
    const getStub = sinon.stub(axios, 'get').callsFake(async () => {
      const stream = new PassThrough();
      stream.end('data');
      return { data: stream };
    });

    const res = await request(app)
      .post('/api/v1/attachments/download/zip')
      .set('Authorization', 'Bearer token')
      .send({
        zipName: 'Batch',
        files: [
          { url: 'https://bucket.amazonaws.com/file1.png', filename: 'file1.png' },
          { url: 'https://example.com/file2.png', filename: 'file2.png' }
        ]
      })
      .expect(200);

    expect(res.headers['content-type']).to.include('application/zip');
    expect(res.headers['content-disposition']).to.include('Batch.zip');
    expect(getStub.callCount).to.equal(1);
  });

  // Crossreference should surface covered vs missing files and skip auto-generated ones.
  it('POST /api/v1/attachments/:projectId/crossreference returns coverage summary', async () => {
    const postStub = sinon.stub(axios, 'post');
    postStub.onCall(0).resolves({
      data: {
        data: [
          { attributes: { sg_uploaded_movie: { id: 100 } } }
        ]
      }
    });
    postStub.onCall(1).resolves({
      data: {
        data: [
          {
            id: 100,
            attributes: {
              filename: 'covered.png',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/covered.png' }
            }
          },
          {
            id: 101,
            attributes: {
              filename: 'missing.png',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/missing.png' },
              image: 'thumb.png'
            }
          },
          {
            id: 102,
            attributes: {
              filename: 'skip_filmstrip_filmstrip',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/skip.png' }
            }
          },
          {
            id: 103,
            attributes: {
              filename: 'skip.webm',
              content_type: 'video/webm',
              this_file: { url: 'https://bucket.amazonaws.com/skip.webm' }
            }
          },
          {
            id: 104,
            attributes: {
              filename: 'aaaaaaaaaaaaaaaa_skip.png',
              content_type: 'image/png',
              this_file: { url: 'https://bucket.amazonaws.com/skip2.png' }
            }
          }
        ]
      }
    });

    const res = await request(app)
      .post('/api/v1/attachments/123/crossreference')
      .set('Authorization', 'Bearer token')
      .expect(200);

    expect(res.body).to.have.property('totalAttachments');
    expect(res.body).to.have.property('coveredAttachments', 1);
    expect(res.body).to.have.property('notCoveredAttachments', 1);
    expect(res.body).to.have.property('missingFiles');
    expect(res.body.missingFiles[0]).to.include({ id: 101, filename: 'missing.png' });
  });

  // Crossreference should return 500 on sgRequest failure.
  it('POST /api/v1/attachments/:projectId/crossreference returns 500 on error', async () => {
    sinon.stub(axios, 'post').rejects(new Error('sg down'));

    const res = await request(app)
      .post('/api/v1/attachments/123/crossreference')
      .set('Authorization', 'Bearer token')
      .expect(500);

    expect(res.body).to.have.property('error', 'Failed to run cross-reference');
  });
});
