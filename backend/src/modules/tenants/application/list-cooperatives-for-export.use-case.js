const CooperativeError = require('../domain/cooperative-error');

function listCooperativesForExport({ repository }) {
  return async (actor) => {
    if (actor?.role !== 'SYSTEM_ADMIN') throw new CooperativeError('FORBIDDEN');
    return repository.listForExport();
  };
}

module.exports = listCooperativesForExport;
