const COLUMNS = 6;
const ROWS = 3;

let board = [];
let currentPlayer = 'X';
let gameOver = false;
let isRolling = false;
/** Coluna sorteada aguardando clique (null = pode tirar dado) */
let pendingColumn = null;

function getPlayerDisplayName(symbol) {
    const id = symbol === 'X' ? 'customNameX' : 'customNameO';
    const el = document.getElementById(id);
    const raw = el ? el.value.trim() : '';
    if (!raw) return symbol === 'X' ? 'Jogador 1' : 'Jogador 2';
    return raw.slice(0, 28);
}

function getPlayerMeta(symbol) {
    return { name: getPlayerDisplayName(symbol), symbol };
}

function initBoard() {
    board = Array(COLUMNS)
        .fill(null)
        .map(() => Array(ROWS).fill(null));
}

function getCell(col, row) {
    if (col < 0 || col >= COLUMNS || row < 0 || row >= ROWS) return null;
    return board[col][row];
}

function canPlayInColumn(col) {
    for (let row = 0; row < ROWS; row++) {
        if (board[col][row] === null) return true;
    }
    return false;
}

/** Coluna sem casas vazias: a vez vai para o oponente. `columnDisplayNumber` = 1–6. */
function passTurnOpponentBecauseColumnFull(columnDisplayNumber) {
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updatePlayerDisplay();
    const p = getPlayerMeta(currentPlayer);
    showMessage(
        `Coluna ${columnDisplayNumber} está cheia — passa a vez para o oponente (${p.name}, ${p.symbol}).`,
        'warning'
    );
}

/** Marca na casa exata (linha = 0 no topo, 2 embaixo). */
function playAt(col, row) {
    if (row < 0 || row >= ROWS || board[col][row] !== null) return false;
    board[col][row] = currentPlayer;
    return true;
}

/**
 * Vitória: sequência de 3. Barreira entre colunas 3 e 4 (índices 2 e 3):
 * horizontal e diagonal só nos blocos esquerdo (cols 0–2) ou direito (3–5).
 */
function checkWin() {
    const pushLine = (w, pts) => ({ winner: w, line: pts });

    for (let row = 0; row < ROWS; row++) {
        const a = getCell(0, row);
        const b = getCell(1, row);
        const c = getCell(2, row);
        if (a && a === b && a === c) {
            return pushLine(a, [[0, row], [1, row], [2, row]]);
        }
    }

    for (let row = 0; row < ROWS; row++) {
        const a = getCell(3, row);
        const b = getCell(4, row);
        const c = getCell(5, row);
        if (a && a === b && a === c) {
            return pushLine(a, [[3, row], [4, row], [5, row]]);
        }
    }

    for (let col = 0; col < COLUMNS; col++) {
        const a = board[col][0];
        const b = board[col][1];
        const c = board[col][2];
        if (a && a === b && a === c) {
            return pushLine(a, [[col, 0], [col, 1], [col, 2]]);
        }
    }

    {
        const a = getCell(0, 0);
        const b = getCell(1, 1);
        const d = getCell(2, 2);
        if (a && a === b && a === d) {
            return pushLine(a, [[0, 0], [1, 1], [2, 2]]);
        }
    }
    {
        const a = getCell(2, 0);
        const b = getCell(1, 1);
        const d = getCell(0, 2);
        if (a && a === b && a === d) {
            return pushLine(a, [[2, 0], [1, 1], [0, 2]]);
        }
    }

    {
        const a = getCell(3, 0);
        const b = getCell(4, 1);
        const d = getCell(5, 2);
        if (a && a === b && a === d) {
            return pushLine(a, [[3, 0], [4, 1], [5, 2]]);
        }
    }
    {
        const a = getCell(5, 0);
        const b = getCell(4, 1);
        const d = getCell(3, 2);
        if (a && a === b && a === d) {
            return pushLine(a, [[5, 0], [4, 1], [3, 2]]);
        }
    }

    return null;
}

function isBoardFull() {
    for (let c = 0; c < COLUMNS; c++) {
        for (let r = 0; r < ROWS; r++) {
            if (board[c][r] === null) return false;
        }
    }
    return true;
}

function openGameEndModal(config) {
    const modal = document.getElementById('gameModal');
    const icon = document.getElementById('gameModalIcon');
    const title = document.getElementById('gameModalTitle');
    const subtitle = document.getElementById('gameModalSubtitle');
    modal.classList.remove('game-modal--win-x', 'game-modal--win-o', 'game-modal--draw');
    if (config.kind === 'win') {
        const w = config.winner;
        const p = getPlayerMeta(w);
        modal.classList.add(w === 'X' ? 'game-modal--win-x' : 'game-modal--win-o');
        icon.textContent = '🏆';
        title.textContent = 'Vitória!';
        subtitle.textContent = `${p.name} (${p.symbol}) fechou uma sequência de 3 e venceu a partida.`;
    } else {
        modal.classList.add('game-modal--draw');
        icon.textContent = '🤝';
        title.textContent = 'Empate!';
        subtitle.textContent =
            'O tabuleiro encheu sem sequência de 3 — o jogo terminou em empate. Podem jogar de novo!';
    }
    modal.setAttribute('aria-hidden', 'false');
    modal.classList.add('is-open');
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => {
        document.getElementById('gameModalBtn').focus();
    });
}

function closeGameEndModal() {
    const modal = document.getElementById('gameModal');
    modal.classList.remove('is-open', 'game-modal--win-x', 'game-modal--win-o', 'game-modal--draw');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
}

function clearHighlights() {
    document.querySelectorAll('.cell.highlight, .cell.winning-line').forEach((el) => {
        el.classList.remove('highlight', 'winning-line');
    });
}

function highlightColumn(col) {
    document.querySelectorAll('.cell.highlight').forEach((cell) => cell.classList.remove('highlight'));
    const boardEl = document.getElementById('board');
    if (col === null) {
        boardEl.classList.remove('awaiting-placement');
        return;
    }
    boardEl.classList.add('awaiting-placement');
    for (let row = 0; row < ROWS; row++) {
        const cell = document.getElementById(`cell-${col}-${row}`);
        if (cell) cell.classList.add('highlight');
    }
}

function highlightWinningLine(line) {
    line.forEach(([col, row]) => {
        const cell = document.getElementById(`cell-${col}-${row}`);
        if (cell) cell.classList.add('winning-line');
    });
}

function syncTurnTheme() {
    const body = document.body;
    body.classList.remove('turn-x', 'turn-o', 'game-over');
    if (gameOver) {
        body.classList.add('game-over');
        return;
    }
    body.classList.add(currentPlayer === 'X' ? 'turn-x' : 'turn-o');
}

function updatePlayerDisplay() {
    const p = getPlayerMeta(currentPlayer);
    document.getElementById('playerName').textContent = `${p.name} (${p.symbol})`;
    const sym = document.getElementById('playerSymbol');
    sym.textContent = p.symbol;
    sym.classList.remove('x', 'o');
    sym.classList.add(currentPlayer === 'X' ? 'x' : 'o');
    syncTurnTheme();
}

function setRollEnabled(on) {
    document.getElementById('rollButton').disabled = !on || gameOver;
}

function showMessage(text, type = 'info') {
    const msgDiv = document.getElementById('message');
    msgDiv.classList.remove('message--anim');
    msgDiv.className = `message ${type}`;
    msgDiv.textContent = text;
    msgDiv.style.display = 'block';
    requestAnimationFrame(() => {
        msgDiv.classList.add('message--anim');
    });
}

function hideMessage() {
    const msgDiv = document.getElementById('message');
    msgDiv.style.display = 'none';
    msgDiv.classList.remove('message--anim');
}

function createBoard() {
    const boardDiv = document.getElementById('board');
    boardDiv.innerHTML = '';

    const topRow = document.createElement('div');
    topRow.className = 'board-top';

    const corner = document.createElement('div');
    corner.className = 'board-corner';
    corner.setAttribute('aria-hidden', 'true');
    topRow.appendChild(corner);

    for (let col = 0; col < COLUMNS; col++) {
        const header = document.createElement('div');
        header.className = 'column-header';
        header.textContent = col + 1;
        topRow.appendChild(header);
    }
    boardDiv.appendChild(topRow);

    const mainRow = document.createElement('div');
    mainRow.className = 'board-main';

    const rowLabels = document.createElement('div');
    rowLabels.className = 'row-labels';
    rowLabels.setAttribute('aria-hidden', 'true');
    for (let row = 0; row < ROWS; row++) {
        const lab = document.createElement('div');
        lab.className = 'row-label';
        lab.textContent = String(row + 1);
        rowLabels.appendChild(lab);
    }
    mainRow.appendChild(rowLabels);

    const columnsWrap = document.createElement('div');
    columnsWrap.className = 'columns-wrap';

    for (let col = 0; col < COLUMNS; col++) {
        const column = document.createElement('div');
        column.className = 'column';
        column.dataset.col = String(col);

        for (let row = 0; row < ROWS; row++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${col}-${row}`;
            cell.dataset.col = String(col);
            cell.dataset.row = String(row);
            cell.title = `Coluna ${col + 1}, linha ${row + 1} (1 = topo)`;
            const v = board[col][row];
            cell.textContent = v || '';
            if (v) cell.classList.add(v.toLowerCase());
            column.appendChild(cell);
        }

        columnsWrap.appendChild(column);
    }

    mainRow.appendChild(columnsWrap);
    boardDiv.appendChild(mainRow);
}

function onBoardClick(e) {
    const cell = e.target.closest('.cell');
    if (!cell || gameOver || pendingColumn === null) return;

    const col = parseInt(cell.dataset.col, 10);
    const row = parseInt(cell.dataset.row, 10);

    if (col !== pendingColumn) {
        showMessage(`Clique na coluna ${pendingColumn + 1} (destacada).`, 'warning');
        return;
    }

    if (!canPlayInColumn(col)) {
        pendingColumn = null;
        document.getElementById('board').classList.remove('awaiting-placement');
        highlightColumn(null);
        passTurnOpponentBecauseColumnFull(col + 1);
        setTimeout(() => {
            hideMessage();
            setRollEnabled(true);
        }, 2000);
        return;
    }

    if (board[col][row] !== null) {
        showMessage('Clique numa casa vazia — a marca fica exatamente onde você clicar.', 'warning');
        return;
    }

    playAt(col, row);
    pendingColumn = null;
    document.getElementById('board').classList.remove('awaiting-placement');
    highlightColumn(null);
    createBoard();

    const winResult = checkWin();
    if (winResult) {
        gameOver = true;
        syncTurnTheme();
        hideMessage();
        highlightWinningLine(winResult.line);
        setRollEnabled(false);
        openGameEndModal({ kind: 'win', winner: winResult.winner });
        return;
    }

    if (isBoardFull()) {
        gameOver = true;
        syncTurnTheme();
        hideMessage();
        setRollEnabled(false);
        openGameEndModal({ kind: 'draw' });
        return;
    }

    hideMessage();
    currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
    updatePlayerDisplay();
    setRollEnabled(true);
}

function roll() {
    if (gameOver || isRolling || pendingColumn !== null) return;

    isRolling = true;
    setRollEnabled(false);

    const diceBox = document.getElementById('diceBox');
    diceBox.classList.add('rolling');

    const interval = setInterval(() => {
        diceBox.textContent = String(Math.floor(Math.random() * 6) + 1);
    }, 80);

    setTimeout(() => {
        clearInterval(interval);
        diceBox.classList.remove('rolling');
        const result = Math.floor(Math.random() * 6) + 1;
        diceBox.textContent = String(result);
        const col = result - 1;

        if (!canPlayInColumn(col)) {
            passTurnOpponentBecauseColumnFull(result);
            isRolling = false;
            setTimeout(() => {
                hideMessage();
                setRollEnabled(true);
            }, 2000);
            return;
        }

        pendingColumn = col;
        highlightColumn(col);
        showMessage(
            `Dado: ${result}. Clique na casa vazia que quiser na coluna ${result} (linha 1 = topo).`,
            'info'
        );
        isRolling = false;
    }, 650);
}

function resetGame() {
    closeGameEndModal();
    initBoard();
    currentPlayer = 'X';
    gameOver = false;
    isRolling = false;
    pendingColumn = null;
    document.getElementById('board').classList.remove('awaiting-placement');
    document.getElementById('diceBox').textContent = '-';
    hideMessage();
    clearHighlights();
    createBoard();
    updatePlayerDisplay();
    setRollEnabled(true);
}

document.getElementById('rollButton').addEventListener('click', roll);
document.getElementById('resetButton').addEventListener('click', resetGame);
document.getElementById('board').addEventListener('click', onBoardClick);
document.getElementById('gameModalBtn').addEventListener('click', resetGame);
document.getElementById('gameModalBackdrop').addEventListener('click', resetGame);
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('gameModal').classList.contains('is-open')) {
        resetGame();
    }
});

['customNameX', 'customNameO'].forEach((id) => {
    document.getElementById(id).addEventListener('input', () => {
        if (!gameOver) updatePlayerDisplay();
    });
});

initBoard();
createBoard();
updatePlayerDisplay();
