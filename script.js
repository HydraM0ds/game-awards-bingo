// Game Awards Bingo
//
// The card has 25 squares. The middle square always stays in the middle;
// Shuffle mixes the other 24. Marks, layout, edited squares and theme are
// saved in this browser's localStorage. A layout can be shared with a
// "#card<number>" link, where the number is the shuffle seed (0 = original).

// ---------- Theme (runs before the page paints, to avoid a flash) ----------

const THEME_KEY = 'tga-theme';
const THEMES = ['auto', 'light', 'dark'];

function readStorage(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

// The theme is stored as a plain word ("auto", "light" or "dark"), not JSON.
function readTheme() {
  let saved = null;
  try { saved = localStorage.getItem(THEME_KEY); } catch { /* storage unavailable */ }
  return THEMES.includes(saved) ? saved : 'auto';
}

function saveTheme(theme) {
  try { localStorage.setItem(THEME_KEY, theme); } catch { /* storage unavailable */ }
}

function applyTheme(theme) {
  const root = document.documentElement;
  if (theme === 'auto') delete root.dataset.theme;
  else root.dataset.theme = theme;
}

applyTheme(readTheme());

// ---------- Card ----------

const DEFAULT_SQUARES = [
  'Fortnite announcement (not so Epic)',
  'MatPat cameo',
  'GTA 6 sweep (wins 6 of its 8 noms)',
  'Ubislop: Ubisoft game no one wants',
  'Silver Pines wins Best Debut Indie',
  'Highguard-esque announcement',
  'Physint announcement',
  'Valve announcement',
  'Sony exclusive gets a remaster',
  'A category winner nobody cares about',
  'Live-action video game adaptation',
  'Ohnepixel wins Streamer of the Year',
  'Geoff Keighley does something wild or goofy',
  '中国游戏 (Chinese game)',
  'VTuber appears randomly',
  'RE9 DLC or Code: Veronica / Wesker reveal',
  'Gooner game',
  '"Indie" studio with 100+ staff',
  'Winner gets played off mid-speech',
  'Capcom sweep (wins 3 awards)',
  'Muppets appearance',
  "GTA 6 doesn't win GOTY",
  'Trailer ends with a 2028 or later date',
  'Musical performance longer than 5 minutes',
  'Palworld-style anime ripoff game',
];

const SIZE = 5;
const CELLS = SIZE * SIZE;
const CENTER = 12;
const MAX_SQUARE_LENGTH = 120;
const COLUMN_LETTERS = 'BINGO';

const CARD_KEY = 'tga-group-bingo-v1';
const SQUARES_KEY = 'tga-squares-v1';

// Every row, column and both diagonals, as lists of cell positions.
const LINES = (() => {
  const range = [...Array(SIZE).keys()];
  const lines = [];
  for (const i of range) {
    lines.push(range.map(j => i * SIZE + j)); // row
    lines.push(range.map(j => j * SIZE + i)); // column
  }
  lines.push(range.map(i => i * SIZE + i));
  lines.push(range.map(i => i * SIZE + (SIZE - 1 - i)));
  return lines;
})();

// Square texts, indexed like DEFAULT_SQUARES, with any saved edits applied.
const squares = loadSquares();

// Current card: seed, cells (square index at each position) and marks.
let card;

function loadSquares() {
  const texts = DEFAULT_SQUARES.slice();
  const saved = readStorage(SQUARES_KEY);
  if (Array.isArray(saved) && saved.length === CELLS) {
    saved.forEach((text, i) => {
      if (typeof text === 'string' && text.trim()) {
        texts[i] = text.trim().slice(0, MAX_SQUARE_LENGTH);
      }
    });
  }
  return texts;
}

function saveSquares() {
  // Store only edited squares, so changing a default later still reaches players.
  writeStorage(SQUARES_KEY, squares.map((text, i) => (text === DEFAULT_SQUARES[i] ? '' : text)));
}

// Small seeded random number generator (mulberry32), so a seed always gives the same layout.
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Returns the square index for each of the 25 positions. Seed 0 is the original order.
function deal(seed) {
  const order = [...Array(CELLS).keys()].filter(i => i !== CENTER);
  if (seed) {
    const random = seededRandom(seed);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
  }
  order.splice(CENTER, 0, CENTER);
  return order;
}

function newCard(seed) {
  return { seed, cells: deal(seed), marks: Array(CELLS).fill(false) };
}

function isValidCard(saved) {
  return saved
    && Number.isInteger(saved.seed)
    && Array.isArray(saved.cells) && saved.cells.length === CELLS
    && Array.isArray(saved.marks) && saved.marks.length === CELLS;
}

function loadCard() {
  const saved = readStorage(CARD_KEY);
  const match = location.hash.match(/^#card(\d+)$/);
  if (match) {
    const seed = Number(match[1]);
    return isValidCard(saved) && saved.seed === seed ? saved : newCard(seed);
  }
  return isValidCard(saved) ? saved : newCard(0);
}

function saveCard() {
  writeStorage(CARD_KEY, card);
}

function updateHash() {
  try { history.replaceState(null, '', '#card' + card.seed); } catch { /* not allowed here */ }
}

function render() {
  const winning = new Set(
    LINES.filter(line => line.every(pos => card.marks[pos])).flat()
  );
  const grid = document.getElementById('grid');
  grid.replaceChildren(...card.cells.map((squareIndex, pos) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = winning.has(pos) ? 'square win' : 'square';
    button.dataset.pos = pos;
    button.setAttribute('role', 'gridcell');
    button.setAttribute('aria-pressed', String(card.marks[pos]));
    button.textContent = squares[squareIndex];
    return button;
  }));
}

// ---------- Square editor ----------

function openEditor() {
  const fields = document.getElementById('fields');
  fields.replaceChildren(...card.cells.map((squareIndex, pos) => {
    const label = document.createElement('label');
    const tag = document.createElement('span');
    const input = document.createElement('input');
    tag.textContent = COLUMN_LETTERS[pos % SIZE] + (Math.floor(pos / SIZE) + 1);
    input.id = 'square-' + squareIndex;
    input.value = squares[squareIndex];
    input.placeholder = DEFAULT_SQUARES[squareIndex];
    input.maxLength = MAX_SQUARE_LENGTH;
    input.dataset.square = squareIndex;
    label.append(tag, input);
    return label;
  }));
  document.getElementById('editor').hidden = false;
  document.getElementById('edit').setAttribute('aria-expanded', 'true');
  fields.querySelector('input').focus();
}

function closeEditor() {
  document.getElementById('editor').hidden = true;
  const editButton = document.getElementById('edit');
  editButton.setAttribute('aria-expanded', 'false');
  editButton.focus();
}

function saveEditor(event) {
  event.preventDefault();
  for (const input of document.querySelectorAll('#fields input')) {
    const squareIndex = Number(input.dataset.square);
    const text = input.value.trim() || DEFAULT_SQUARES[squareIndex];
    if (text !== squares[squareIndex]) {
      squares[squareIndex] = text;
      card.marks[card.cells.indexOf(squareIndex)] = false; // a changed square starts unmarked
    }
  }
  saveSquares();
  saveCard();
  render();
  closeEditor();
}

function resetEditor() {
  for (const input of document.querySelectorAll('#fields input')) {
    input.value = DEFAULT_SQUARES[Number(input.dataset.square)];
  }
}

// ---------- Start up ----------

function showTheme(theme) {
  document.getElementById('theme').textContent = 'Theme: ' + theme[0].toUpperCase() + theme.slice(1);
}

document.addEventListener('DOMContentLoaded', () => {
  card = loadCard();
  updateHash();
  saveCard();
  render();

  let theme = readTheme();
  showTheme(theme);

  document.getElementById('grid').addEventListener('click', event => {
    const square = event.target.closest('.square');
    if (!square) return;
    const pos = Number(square.dataset.pos);
    card.marks[pos] = !card.marks[pos];
    saveCard();
    render();
  });

  document.getElementById('shuffle').addEventListener('click', () => {
    card = newCard(1 + Math.floor(Math.random() * 1e9));
    updateHash();
    saveCard();
    render();
  });

  document.getElementById('theme').addEventListener('click', () => {
    theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
    applyTheme(theme);
    saveTheme(theme);
    showTheme(theme);
  });

  document.getElementById('edit').addEventListener('click', () => {
    if (document.getElementById('editor').hidden) openEditor();
    else closeEditor();
  });
  document.getElementById('cancel').addEventListener('click', closeEditor);
  document.getElementById('reset').addEventListener('click', resetEditor);
  document.getElementById('editor').addEventListener('submit', saveEditor);

  window.addEventListener('hashchange', () => {
    card = loadCard();
    saveCard();
    render();
  });
});
