const { uuid } = require('../../domain/value-objects/programming-request');
const { ProgrammingSourceError } = require('../../domain/errors/programming-persistence-errors');

function getRouteSheetProgramming({ programmingRepository, read = 'findSnapshot' }) {
  return async ({ routeSheetId, cooperativeId }) => {
    const context = { routeSheetId: uuid(routeSheetId), cooperativeId: uuid(cooperativeId) };
    if (!programmingRepository?.[read]) throw new ProgrammingSourceError();
    return programmingRepository[read](context);
  };
}

module.exports = getRouteSheetProgramming;
