/**
 * API auth middleware tests
 *
 * Ensures protected routes require Authorization and the download
 * endpoint is allowed without auth.
 */
import request from 'supertest';
import { expect } from 'chai';
import app from '../app.mjs';

describe('API auth middleware', () => {
  it('blocks POST /api/v1/projects without Authorization', async () => {
    await request(app)
      .post('/api/v1/projects')
      .expect(401);
  });

  it('blocks POST /api/v1/versions/:projectId without Authorization', async () => {
    await request(app)
      .post('/api/v1/versions/123')
      .expect(401);
  });

  it('blocks POST /api/v1/attachments/:projectId/crossreference without Authorization', async () => {
    await request(app)
      .post('/api/v1/attachments/123/crossreference')
      .expect(401);
  });

  it('blocks POST /api/v1/attachments/download/zip without Authorization', async () => {
    await request(app)
      .post('/api/v1/attachments/download/zip')
      .send({ files: [{ url: 'https://example.com/file', filename: 'x' }], zipName: 'z' })
      .expect(401);
  });

  it('allows GET /api/v1/attachments/download without Authorization', async () => {
    const res = await request(app)
      .get('/api/v1/attachments/download')
      .expect(400);

    expect(res.body).to.have.property('error');
  });
});
