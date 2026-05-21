import { expect } from 'chai';
import sinon from 'sinon';
import axios from 'axios';
import { sgRequest } from '../utils/apiClient.mjs';

describe('apiClient', () => {
  afterEach(() => sinon.restore());

  it('calls axios.post with fallback URL and proper headers', async () => {
    const postStub = sinon.stub(axios, 'post').resolves({ data: { result: 'ok' } });

    // ensure env fallback is used by clearing SG_URL
    const original = process.env.SG_URL;
    delete process.env.SG_URL;

    const result = await sgRequest('my-token', '/test-endpoint', { foo: 'bar' });

    expect(result).to.deep.equal({ result: 'ok' });
    expect(postStub.calledOnce).to.be.true;
    const [url, data, config] = postStub.firstCall.args;
    expect(url).to.include('/api/v1/test-endpoint');
    expect(config.headers).to.have.property('Authorization', 'Bearer my-token');
    expect(config.headers).to.have.property('Content-Type');

    // restore
    if (original) process.env.SG_URL = original;
  });

  it('propagates axios errors', async () => {
    sinon.stub(axios, 'post').rejects(new Error('network'));
    try {
      await sgRequest('token', '/x', {});
      throw new Error('should have thrown');
    } catch (err) {
      expect(err).to.be.instanceOf(Error);
      expect(err.message).to.equal('network');
    }
  });
});
