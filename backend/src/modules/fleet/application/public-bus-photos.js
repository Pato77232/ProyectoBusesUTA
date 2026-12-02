// CRF-000062: API pública de solo lectura para mostrar el bus en la búsqueda.
// Solo expone si hay foto y los bytes de la foto principal; nunca placa, VIN ni asientos.
function createPublicBusPhotos({ repository, storage }) {
  return Object.freeze({
    async findBusIdsWithPhotos(buses) {
      if (!Array.isArray(buses) || !buses.length) return [];
      return repository.listBusIdsWithPhotos(buses);
    },
    async readPrimaryPhoto({ busId, cooperativeId }) {
      const photo = await repository.findPrimaryPhoto({ busId, cooperativeId });
      if (!photo) return null;
      return {
        contentType: photo.contentType,
        bytes: await storage.read({ busId, fileKey: photo.fileKey, size: photo.size }),
      };
    },
  });
}

module.exports = createPublicBusPhotos;
