import { ecuadorDate } from './upcoming.js';

const date = document.querySelector('#home-date');
if (date) {
  const today = ecuadorDate(Date.now());
  date.value = today;
  date.min = today;
}
