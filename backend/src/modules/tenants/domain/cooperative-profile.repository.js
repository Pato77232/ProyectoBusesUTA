/** Puerto del perfil de la cooperativa (CRF-000060). Siempre recibe el id de la sesión. */
class CooperativeProfileRepository {
  async findProfile() {
    throw new Error('CooperativeProfileRepository.findProfile debe implementarse.');
  }

  async updateProfile() {
    throw new Error('CooperativeProfileRepository.updateProfile debe implementarse.');
  }

  async saveLogo() {
    throw new Error('CooperativeProfileRepository.saveLogo debe implementarse.');
  }

  async findLogo() {
    throw new Error('CooperativeProfileRepository.findLogo debe implementarse.');
  }

  /** CRF-000066: logo anterior y restitución (intercambio con el vigente). */
  async findPreviousLogo() {
    throw new Error('CooperativeProfileRepository.findPreviousLogo debe implementarse.');
  }

  async restorePreviousLogo() {
    throw new Error('CooperativeProfileRepository.restorePreviousLogo debe implementarse.');
  }
}

module.exports = CooperativeProfileRepository;
