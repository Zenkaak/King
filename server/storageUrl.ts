import crypto from 'node:crypto';

const storageEnv = (key: string) => String(process.env[key] || '').trim();

function awsEncode(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
}

function hmac(key: string | Buffer, value: string, encoding?: 'hex') {
  const digest = crypto.createHmac('sha256', key).update(value);
  return encoding ? digest.digest(encoding) : digest.digest();
}

export function storageUrl(key: string, method: 'PUT' | 'GET', _mime = 'application/octet-stream') {
  const endpoint = storageEnv('AWS_ENDPOINT_URL_S3');
  const access = storageEnv('AWS_ACCESS_KEY_ID');
  const secret = storageEnv('AWS_SECRET_ACCESS_KEY');
  const configuredRegion = storageEnv('AWS_REGION');
  const bucket = storageEnv('S3_BUCKET') || storageEnv('NEON_STORAGE_BUCKET') || 'documents';
  if (!endpoint || !access || !secret) throw Error('ATTACHMENT_STORAGE_CONFIG');

  const host = new URL(endpoint).host;
  const endpointRegion = host.match(/\.([a-z]{2}-[a-z]+-\d)\.aws\.neon\.tech$/)?.[1];
  const region = endpointRegion || configuredRegion || 'us-east-2';
  const bucketTime = method === 'GET' ? Math.floor(Date.now() / 600000) * 600000 : Date.now();
  const now = new Date(bucketTime);
  const amz = now.toISOString().slice(0, 19).replace(/[-:T]/g, '') + 'Z';
  const day = amz.slice(0, 8);
  const scope = day + '/' + region + '/s3/aws4_request';
  const path = '/' + bucket + '/' + key.split('/').map(awsEncode).join('/');
  const params: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': access + '/' + scope,
    'X-Amz-Date': amz,
    'X-Amz-Expires': method === 'GET' ? '3600' : '300',
    'X-Amz-SignedHeaders': 'host',
  };
  const canonicalQuery = Object.keys(params)
    .sort()
    .map((k) => awsEncode(k) + '=' + awsEncode(params[k]))
    .join('&');
  const canonical = [method, path, canonicalQuery, 'host:' + host + '\n', 'host', 'UNSIGNED-PAYLOAD'].join('\n');
  const toSign = ['AWS4-HMAC-SHA256', amz, scope, crypto.createHash('sha256').update(canonical).digest('hex')].join('\n');
  const kDate = hmac('AWS4' + secret, day);
  const kRegion = hmac(kDate, region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = hmac(kSigning, toSign, 'hex') as string;
  return endpoint.replace(/\/$/, '') + path + '?' + canonicalQuery + '&X-Amz-Signature=' + signature;
}

export function resolveSafeMediaUrl(value: string) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    if (raw.startsWith('neon-object:')) return storageUrl(raw.slice(12), 'GET');
    if (raw.startsWith('s3://')) return storageUrl(raw.slice(5).replace(/^documents\//, ''), 'GET');
  } catch {
    return '';
  }
  return /^https?:\/\/[^\s"'<>]+$/i.test(raw) ? raw : '';
}
