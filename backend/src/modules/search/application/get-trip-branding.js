const { URLSearchParams } = require('node:url');
const DomainError = require('../../../shared/errors/domain-error');
const { tripSegment } = require('../domain/trip-image-request');

const notFound = () =>
  new DomainError('No encontramos la identidad de este viaje.', 'TRIP_BRANDING_NOT_FOUND', 404);
const color = (value) => (/^#[0-9a-f]{6}$/i.test(value) ? value : null);

module.exports =
  ({ tripSearch, cooperativeQueries }) =>
  async (input) => {
    let segment;
    try {
      segment = tripSegment(input);
    } catch {
      throw notFound();
    }
    try {
      const owner = await tripSearch.findOwner(segment);
      if (!owner) throw notFound();
      const [profile] = await cooperativeQueries.findByIds([owner.cooperativeId]);
      if (!profile || profile.status !== 'ACTIVE') throw notFound();
      const query = new URLSearchParams(input.query);
      return {
        branding: {
          name: profile.name,
          primaryColor: color(profile.primary_color),
          secondaryColor: color(profile.secondary_color),
          logoSrc: profile.has_logo
            ? `/api/v1/trips/${segment.tripId}/cooperative-logo?${query}`
            : null,
        },
      };
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError('No se pudo cargar la identidad.', 'SEARCH_UNAVAILABLE', 503);
    }
  };
