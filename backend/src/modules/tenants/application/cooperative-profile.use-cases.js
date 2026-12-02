const CooperativeError = require('../domain/cooperative-error');
const { createProfileChanges } = require('../domain/cooperative-profile');

// CRF-000060: la cooperativa sale siempre de la sesión autenticada, nunca del cuerpo.
const STAFF_ROLES = ['COOPERATIVE_ADMIN', 'CLERK'];

function staffCooperative(actor, roles = STAFF_ROLES) {
  if (!roles.includes(actor?.role) || typeof actor.cooperative_id !== 'string')
    throw new CooperativeError('FORBIDDEN');
  return actor.cooperative_id;
}
const adminCooperative = (actor) => staffCooperative(actor, ['COOPERATIVE_ADMIN']);
function found(value) {
  if (!value) throw new CooperativeError('COOPERATIVE_NOT_FOUND');
  return value;
}

const getOwnProfile =
  ({ repository }) =>
  async (actor) =>
    found(await repository.findProfile(staffCooperative(actor)));

const updateOwnProfile =
  ({ repository }) =>
  async (input, actor) => {
    const cooperativeId = adminCooperative(actor);
    return found(await repository.updateProfile(cooperativeId, createProfileChanges(input)));
  };

/** `logo` ya viene decodificado y validado por la capa HTTP. */
const setOwnLogo =
  ({ repository }) =>
  async (logo, actor) =>
    found(await repository.saveLogo(adminCooperative(actor), logo));

const getOwnLogo =
  ({ repository }) =>
  async (actor) =>
    found(await repository.findLogo(staffCooperative(actor)));

module.exports = { getOwnProfile, updateOwnProfile, setOwnLogo, getOwnLogo };
