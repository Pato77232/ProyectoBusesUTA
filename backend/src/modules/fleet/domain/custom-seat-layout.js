const { createSeatLayout, InvalidSeatLayoutError } = require('./seat-layout');

const MAX_LAYOUT_NAME_LENGTH = 100;

class SeatLayoutError extends Error {
  constructor(code, message, httpStatus) {
    super(message);
    this.name = 'SeatLayoutError';
    this.code = code;
    this.httpStatus = httpStatus;
  }
}
function invalid() {
  return new SeatLayoutError(
    'SEAT_LAYOUT_INVALID',
    'Revisa el nombre, las posiciones y la numeración consecutiva de los asientos.',
    400,
  );
}
function customSeatLayout(input, id, version) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.keys(input).some((key) => !['name', 'decks', 'expectedVersion'].includes(key)) ||
    typeof input.name !== 'string' ||
    !input.name.trim() ||
    input.name.trim().length > MAX_LAYOUT_NAME_LENGTH ||
    !Array.isArray(input.decks) ||
    ![1, 2].includes(input.decks.length)
  )
    throw invalid();
  const decks = input.decks.map((deck) => {
    if (
      !deck ||
      Object.keys(deck).some((key) => !['number', 'rows', 'columns', 'elements'].includes(key)) ||
      !Array.isArray(deck.elements)
    )
      throw invalid();
    for (const element of deck.elements) {
      if (
        !element ||
        Object.keys(element).some(
          (key) =>
            ![
              'key',
              'kind',
              'row',
              'column',
              'rowSpan',
              'columnSpan',
              'label',
              'category',
            ].includes(key),
        )
      )
        throw invalid();
    }
    return deck;
  });
  const capacity = decks.reduce(
    (count, deck) => count + deck.elements.filter((e) => e.kind === 'SEAT').length,
    0,
  );
  try {
    return createSeatLayout({
      id,
      version,
      name: input.name.trim(),
      arrangement: 'CUSTOM',
      capacity,
      decks,
    });
  } catch (error) {
    if (error instanceof InvalidSeatLayoutError) throw invalid();
    throw error;
  }
}
module.exports = { customSeatLayout, SeatLayoutError };
