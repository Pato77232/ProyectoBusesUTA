const path = require('node:path');
const Busboy = require('busboy');
const sharp = require('sharp');

// CRF-000060: un único archivo `logo`, PNG o JPEG, decodificado completo antes de guardarse.
const MAX_LOGO_BYTES = 1_048_576;
const MAX_LOGO_PIXELS = 2000;
const MAX_REQUEST_BYTES = MAX_LOGO_BYTES + 16_384;
const FORMATS = { '.png': 'png', '.jpg': 'jpeg', '.jpeg': 'jpeg' };

class LogoUploadError extends Error {
  constructor(code = 'INVALID_LOGO') {
    const statuses = { INVALID_LOGO: 400, LOGO_TOO_LARGE: 413, UNSUPPORTED_MEDIA_TYPE: 415 };
    super(code);
    this.name = 'LogoUploadError';
    this.code = code;
    this.httpStatus = statuses[code];
  }
}

function readLogoMultipart(req) {
  if (!/^multipart\/form-data(?:;|$)/i.test(req.headers['content-type'] || ''))
    return Promise.reject(new LogoUploadError('UNSUPPORTED_MEDIA_TYPE'));
  if (Number(req.headers['content-length']) > MAX_REQUEST_BYTES)
    return Promise.reject(new LogoUploadError('LOGO_TOO_LARGE'));
  return new Promise((resolve, reject) => {
    let parser;
    try {
      parser = Busboy({
        headers: req.headers,
        limits: { fileSize: MAX_LOGO_BYTES + 1, files: 2, fields: 0, parts: 2 },
      });
    } catch {
      reject(new LogoUploadError());
      return;
    }
    let settled = false;
    let logo;
    const fail = (error = new LogoUploadError()) => {
      if (settled) return;
      settled = true;
      req.unpipe(parser);
      process.nextTick(() => parser.destroy());
      if (!req.destroyed) req.resume();
      reject(error);
    };
    parser.on('error', () => fail());
    for (const event of ['filesLimit', 'fieldsLimit', 'partsLimit']) parser.on(event, () => fail());
    parser.on('field', () => fail());
    parser.on('file', (name, file, info) => {
      file.on('error', () => fail());
      if (name !== 'logo' || logo) {
        file.resume();
        return fail();
      }
      const chunks = [];
      logo = { originalName: info.filename, contentType: info.mimeType };
      file.on('limit', () => fail(new LogoUploadError('LOGO_TOO_LARGE')));
      file.on('data', (chunk) => chunks.push(chunk));
      file.on('end', () => {
        if (!settled) logo.bytes = Buffer.concat(chunks);
      });
    });
    parser.on('close', () => {
      if (settled) return;
      if (!logo?.bytes?.length) return fail();
      settled = true;
      req.unpipe(parser);
      resolve(logo);
    });
    req.pipe(parser);
  });
}

async function validateLogo(logo) {
  const expected = FORMATS[path.extname(logo.originalName || '').toLowerCase()];
  if (!expected || logo.contentType !== `image/${expected}`) throw new LogoUploadError();
  try {
    const image = sharp(logo.bytes, { failOn: 'warning' });
    const metadata = await image.metadata();
    if (
      metadata.format !== expected ||
      metadata.width > MAX_LOGO_PIXELS ||
      metadata.height > MAX_LOGO_PIXELS
    )
      throw new Error('Formato o dimensiones no permitidos.');
    // stats obliga a decodificar todos los píxeles: detecta imágenes truncadas.
    await image.stats();
  } catch {
    throw new LogoUploadError();
  }
  return { contentType: logo.contentType, bytes: logo.bytes };
}

module.exports = { readLogoMultipart, validateLogo, LogoUploadError, MAX_LOGO_BYTES };
