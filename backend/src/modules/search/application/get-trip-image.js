// CRF-000062: imagen pública (foto del bus o logo) de un viaje vendible en el tramo pedido.
const DomainError = require('../../../shared/errors/domain-error');
const { tripImageRequest, TRIP_IMAGE_KINDS } = require('../domain/trip-image-request');

const IMAGE_TYPES = ['image/jpeg', 'image/png'];

const notFound = () =>
  new DomainError('No hay imagen para este viaje.', 'TRIP_IMAGE_NOT_FOUND', 404);
const unavailable = () =>
  new DomainError('No se pudo cargar la imagen. Inténtalo de nuevo.', 'SEARCH_UNAVAILABLE', 503);

function readImage({ kind, owner, busPhotos, cooperativeQueries }) {
  return kind === TRIP_IMAGE_KINDS.BUS_PHOTO
    ? busPhotos.readPrimaryPhoto(owner)
    : cooperativeQueries.findLogo(owner.cooperativeId);
}

module.exports =
  ({ tripSearch, busPhotos, cooperativeQueries }) =>
  async (input) => {
    let request;
    try {
      request = tripImageRequest(input);
    } catch {
      throw notFound();
    }
    let image;
    try {
      const owner = await tripSearch.findOwner(request.segment);
      if (!owner) throw notFound();
      image = await readImage({ kind: request.kind, owner, busPhotos, cooperativeQueries });
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw unavailable();
    }
    if (!image) throw notFound();
    if (!IMAGE_TYPES.includes(image.contentType) || !Buffer.isBuffer(image.bytes))
      throw unavailable();
    return { contentType: image.contentType, bytes: image.bytes };
  };
