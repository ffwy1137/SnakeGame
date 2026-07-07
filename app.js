const { createApp, ref, computed, onMounted, onUnmounted, watch } = Vue;

const BOARD_SIZE = 20;
const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const OPPOSITES = { up: 'down', down: 'up', left: 'right', right: 'left' };
const KEY_DIRS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', W: 'up', s: 'down', S: 'down', a: 'left', A: 'left', d: 'right', D: 'right',
};

function randomFood(snake) {
  const occupied = new Set(snake.map(p => `${p.x},${p.y}`));
  const candidates = [];
  for (let x = 0; x < BOARD_SIZE; x++) {
    for (let y = 0; y < BOARD_SIZE; y++) {
      if (!occupied.has(`${x},${y}`)) candidates.push({ x, y });
    }
  }
  if (!candidates.length) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function createInitialSnake() {
  const mid = Math.floor(BOARD_SIZE / 2);
  return [
    { x: mid, y: mid },
    { x: mid, y: mid + 1 },
    { x: mid, y: mid + 2 },
  ];
}

createApp({
  setup() {
    const snake = ref(createInitialSnake());
    const food = ref({ x: 3, y: 3 });
    const direction = ref('up');
    const queuedDir = ref('up');
    const status = ref('idle');
    const score = ref(0);
    const speed = ref(90);

    const _hs = (() => {
      try { return Number(localStorage.getItem('snakeHighScore')) || 0; }
      catch { return 0; }
    })();
    const highScore = ref(_hs);

    const boardStyle = computed(() => ({
      gridTemplateColumns: `repeat(${BOARD_SIZE}, 1fr)`,
    }));

    const cells = computed(() => {
      const map = new Map();
      snake.value.forEach((p, i) => map.set(`${p.x},${p.y}`, i === 0 ? 'head' : 'snake'));
      if (food.value) map.set(`${food.value.x},${food.value.y}`, 'food');

      const arr = [];
      for (let y = 0; y < BOARD_SIZE; y++) {
        for (let x = 0; x < BOARD_SIZE; x++) {
          arr.push({ x, y, type: map.get(`${x},${y}`) || 'empty' });
        }
      }
      return arr;
    });

    const cellKey = (cell) => `${cell.x}-${cell.y}-${cell.type}`;

    let timer = null;

    function resetState() {
      snake.value = createInitialSnake();
      direction.value = 'up';
      queuedDir.value = 'up';
      score.value = 0;
      food.value = randomFood(snake.value) || { x: 0, y: 0 };
    }

    function startGame() {
      resetState();
      status.value = 'playing';
    }

    function pauseGame() {
      if (status.value === 'playing') status.value = 'paused';
    }

    function resumeGame() {
      if (status.value === 'paused') status.value = 'playing';
    }

    function resetGame() {
      status.value = 'idle';
      resetState();
    }

    function restartIfStopped() {
      if (status.value !== 'playing') resetState();
    }

    function changeDirection(dir) {
      if (OPPOSITES[dir] !== direction.value) {
        queuedDir.value = dir;
      }
    }

    function step() {
      direction.value = queuedDir.value;
      const head = snake.value[0];
      const move = DIRECTIONS[direction.value];
      const newHead = { x: head.x + move.x, y: head.y + move.y };

      if (
        newHead.x < 0 || newHead.x >= BOARD_SIZE ||
        newHead.y < 0 || newHead.y >= BOARD_SIZE ||
        snake.value.some(p => p.x === newHead.x && p.y === newHead.y)
      ) {
        return gameOver();
      }

      snake.value.unshift(newHead);

      if (food.value && newHead.x === food.value.x && newHead.y === food.value.y) {
        score.value += 10;
        if (score.value > highScore.value) {
          highScore.value = score.value;
          try { localStorage.setItem('snakeHighScore', highScore.value); } catch {}
        }
        const next = randomFood(snake.value);
        if (!next) return gameOver();
        food.value = next;
      } else {
        snake.value.pop();
      }
    }

    function gameOver() {
      status.value = 'gameover';
      stopLoop();
    }

    function startLoop() {
      stopLoop();
      const ms = Math.max(30, Number(speed.value) || 90);
      timer = setInterval(step, ms);
    }

    function stopLoop() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    watch(status, (val) => {
      if (val === 'playing') startLoop();
      else stopLoop();
    });

    watch(speed, () => {
      if (status.value === 'playing') startLoop();
    });

    function onKey(e) {
      const dir = KEY_DIRS[e.key];
      if (dir) {
        e.preventDefault();
        if (status.value === 'idle' || status.value === 'gameover') startGame();
        changeDirection(dir);
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        if (status.value === 'idle' || status.value === 'gameover') startGame();
        else if (status.value === 'playing') pauseGame();
        else if (status.value === 'paused') resumeGame();
      }
    }

    let touchStart = null;

    function onTouchStart(e) {
      if (e.touches.length === 1) {
        touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    }

    function onTouchMove(e) {
      if (!touchStart) return;
      const t = e.touches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      if (Math.abs(dx) < 20 && Math.abs(dy) < 20) return;

      if (Math.abs(dx) > Math.abs(dy)) {
        changeDirection(dx > 0 ? 'right' : 'left');
      } else {
        changeDirection(dy > 0 ? 'down' : 'up');
      }
      touchStart = { x: t.clientX, y: t.clientY };
    }

    function onTouchEnd() {
      touchStart = null;
    }

    onMounted(() => {
      window.addEventListener('keydown', onKey);
      window.addEventListener('touchstart', onTouchStart, { passive: true });
      window.addEventListener('touchmove', onTouchMove, { passive: true });
      window.addEventListener('touchend', onTouchEnd);
    });

    onUnmounted(() => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      stopLoop();
    });

    return {
      snake, food, direction, status, score, speed, highScore,
      cells, boardStyle, cellKey,
      startGame, pauseGame, resumeGame, resetGame, restartIfStopped,
    };
  },
}).mount('#app');
