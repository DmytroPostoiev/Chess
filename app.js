/* ===== Schach P2P ===== */
(function () {
  "use strict";

  // ---------- i18n ----------
  const I18N = {
    de: {
      title: "Schach", create: "Spiel starten", join: "Beitreten",
      waiting: "Warte auf Mitspieler…", copyCode: "Code kopieren", copyLink: "Link kopieren",
      cancel: "Abbrechen", chat: "Chat", newGame: "Neues Spiel", home: "Zur Startseite",
      promote: "Umwandlung:", lang: "Sprache", bgColor: "Hintergrundfarbe",
      bgImage: "Hintergrundbild", clearBg: "Bild entfernen",
      yourTurn: "du bist dran", turnOf: "am Zug", white: "Weiß", black: "Schwarz",
      connectedW: "Gegner verbunden! Du spielst Weiß.", connectedB: "Verbunden! Du spielst Schwarz.",
      disconnected: "Verbindung unterbrochen…", reconnectWait: "Warte auf erneute Verbindung…",
      lost: "Verbindung verloren. Seite neu laden.", mate: "Schachmatt!", wins: "gewinnt",
      stalemate: "Patt – Unentschieden", draw: "Unentschieden", resignYou: "Du hast aufgegeben",
      resignOpp: "Gegner hat aufgegeben – du gewinnst!", newGameStarted: "Neues Spiel gestartet",
      codeCopied: "Code kopiert!", linkCopied: "Link kopiert!", codeNotFound: "Code nicht gefunden",
      enterCode: "Bitte Code eingeben", connecting: "Verbinde…", gameOver: "Spiel beendet",
      rejoin: "Spiel fortgesetzt"
    },
    en: {
      title: "Chess", create: "Start game", join: "Join",
      waiting: "Waiting for opponent…", copyCode: "Copy code", copyLink: "Copy link",
      cancel: "Cancel", chat: "Chat", newGame: "New game", home: "Home",
      promote: "Promote:", lang: "Language", bgColor: "Background color",
      bgImage: "Background image", clearBg: "Remove image",
      yourTurn: "your turn", turnOf: "to move", white: "White", black: "Black",
      connectedW: "Opponent connected! You play White.", connectedB: "Connected! You play Black.",
      disconnected: "Connection lost…", reconnectWait: "Waiting to reconnect…",
      lost: "Connection lost. Reload page.", mate: "Checkmate!", wins: "wins",
      stalemate: "Stalemate – Draw", draw: "Draw", resignYou: "You resigned",
      resignOpp: "Opponent resigned – you win!", newGameStarted: "New game started",
      codeCopied: "Code copied!", linkCopied: "Link copied!", codeNotFound: "Code not found",
      enterCode: "Please enter code", connecting: "Connecting…", gameOver: "Game over",
      rejoin: "Game resumed"
    },
    ru: {
      title: "Шахматы", create: "Начать игру", join: "Присоединиться",
      waiting: "Ожидание соперника…", copyCode: "Копировать код", copyLink: "Копировать ссылку",
      cancel: "Отмена", chat: "Чат", newGame: "Новая игра", home: "На главную",
      promote: "Превращение:", lang: "Язык", bgColor: "Цвет фона",
      bgImage: "Фоновое изображение", clearBg: "Убрать картинку",
      yourTurn: "ваш ход", turnOf: "ходит", white: "Белые", black: "Чёрные",
      connectedW: "Соперник подключён! Вы играете белыми.", connectedB: "Подключено! Вы играете чёрными.",
      disconnected: "Связь прервана…", reconnectWait: "Ожидание переподключения…",
      lost: "Связь потеряна. Обновите страницу.", mate: "Мат!", wins: "победили",
      stalemate: "Пат – Ничья", draw: "Ничья", resignYou: "Вы сдались",
      resignOpp: "Соперник сдался – вы победили!", newGameStarted: "Новая игра начата",
      codeCopied: "Код скопирован!", linkCopied: "Ссылка скопирована!", codeNotFound: "Код не найден",
      enterCode: "Введите код", connecting: "Подключение…", gameOver: "Игра окончена",
      rejoin: "Игра продолжена"
    },
    uk: {
      title: "Шахи", create: "Почати гру", join: "Приєднатися",
      waiting: "Очікування суперника…", copyCode: "Копіювати код", copyLink: "Копіювати посилання",
      cancel: "Скасувати", chat: "Чат", newGame: "Нова гра", home: "На головну",
      promote: "Перетворення:", lang: "Мова", bgColor: "Колір фону",
      bgImage: "Фонове зображення", clearBg: "Прибрати зображення",
      yourTurn: "ваш хід", turnOf: "ходить", white: "Білі", black: "Чорні",
      connectedW: "Суперник підключився! Ви граєте білими.", connectedB: "Підключено! Ви граєте чорними.",
      disconnected: "Зв'язок перервано…", reconnectWait: "Очікування перепідключення…",
      lost: "Зв'язок втрачено. Оновіть сторінку.", mate: "Мат!", wins: "перемогли",
      stalemate: "Пат – Нічия", draw: "Нічия", resignYou: "Ви здалися",
      resignOpp: "Суперник здався – ви перемогли!", newGameStarted: "Нова гра розпочата",
      codeCopied: "Код скопійовано!", linkCopied: "Посилання скопійовано!", codeNotFound: "Код не знайдено",
      enterCode: "Введіть код", connecting: "Підключення…", gameOver: "Гру завершено",
      rejoin: "Гру продовжено"
    }
  };

  let lang = localStorage.getItem("chess_lang") || "de";

  function t(key) {
    return (I18N[lang] && I18N[lang][key]) || I18N.de[key] || key;
  }

  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });
    document.documentElement.lang = lang;
  }

  // ---------- State ----------
  let game = new Chess();
  let peer = null;
  let conn = null;
  let isHost = false;
  let myColor = "w";
  let selectedSquare = null;
  let lastMove = null;
  let boardFlipped = false;
  let pendingPromotion = null;
  let reconnectAttempts = 0;
  let sessionCode = "";
  let isConnected = false;
  let moveQueue = [];
  let gameEnded = false;

  let dragFrom = null;
  let dragGhost = null;
  let isDragging = false;
  let pointerId = null;

  const PIECES = {
    wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
    bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
  };

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const startScreen = $("start-screen");
  const lobbyScreen = $("lobby-screen");
  const gameScreen = $("game-screen");
  const boardEl = $("board");
  const chatMessages = $("chat-messages");
  const chatInput = $("chat-input");
  const emojiPicker = $("emoji-picker");
  const connectionStatus = $("connection-status");
  const turnIndicator = $("turn-indicator");
  const gameOverEl = $("game-over");
  const gameOverText = $("game-over-text");
  const promotionModal = $("promotion-modal");
  const settingsMenu = $("settings-menu");

  // ---------- Sound (Web Audio – short WhatsApp-like pop) ----------
  let audioCtx = null;
  function playNotifySound() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const ctx = audioCtx;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.12);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.13);
    } catch (_) {}
  }

  // ---------- Persist game for rejoin ----------
  function saveGameState() {
    if (!sessionCode || gameEnded) return;
    try {
      localStorage.setItem("chess_session_" + sessionCode, JSON.stringify({
        fen: game.fen(),
        lastMove,
        myColor,
        isHost,
        ended: gameEnded
      }));
    } catch (_) {}
  }

  function loadGameState(code) {
    try {
      const raw = localStorage.getItem("chess_session_" + code);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) { return null; }
  }

  function clearGameState(code) {
    try { localStorage.removeItem("chess_session_" + (code || sessionCode)); } catch (_) {}
  }

  // ---------- Helpers ----------
  function generateCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function showScreen(id) {
    [startScreen, lobbyScreen, gameScreen].forEach(s => s.classList.add("hidden"));
    $(id).classList.remove("hidden");
  }

  function setStatus(elId, text) {
    const el = $(elId);
    if (el) el.textContent = text;
  }

  function updateConnectionUI(state) {
    connectionStatus.className = "dot " + state;
    isConnected = state === "online";
  }

  function addChat(text, type = "system", playSound = false) {
    const div = document.createElement("div");
    div.className = "chat-msg " + type;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (playSound && type === "them") playNotifySound();
  }

  function send(data) {
    if (conn && conn.open) {
      conn.send(data);
      return true;
    }
    if (data.type === "move") moveQueue.push(data);
    return false;
  }

  function flushQueue() {
    while (moveQueue.length && conn && conn.open) {
      conn.send(moveQueue.shift());
    }
  }

  // ---------- Board ----------
  function renderBoard(animateFrom, animateTo) {
    boardEl.innerHTML = "";
    const flipped = boardFlipped || myColor === "b";

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        const fileIdx = flipped ? 7 - col : col;
        const rankIdx = flipped ? row : 7 - row;
        const sq = String.fromCharCode(97 + fileIdx) + (rankIdx + 1);

        const piece = game.get(sq);
        const isLight = (fileIdx + rankIdx) % 2 === 1;

        const div = document.createElement("div");
        div.className = "square " + (isLight ? "light" : "dark");
        div.dataset.square = sq;

        if (selectedSquare === sq) div.classList.add("selected");
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) div.classList.add("last-move");
        if (piece && piece.type === "k" && game.in_check() && piece.color === game.turn()) {
          div.classList.add("check");
        }

        if (piece) {
          const key = piece.color + piece.type.toUpperCase();
          const span = document.createElement("span");
          span.className = "piece " + (piece.color === "w" ? "white" : "black");
          span.textContent = PIECES[key];
          div.appendChild(span);
          div.classList.add("has-piece");
        }

        if (selectedSquare) {
          const moves = game.moves({ square: selectedSquare, verbose: true });
          if (moves.some(m => m.to === sq)) div.classList.add("possible");
        }

        div.addEventListener("pointerdown", onPointerDown);
        boardEl.appendChild(div);
      }
    }

    // Simple land animation on destination
    if (animateTo) {
      const dest = boardEl.querySelector(`[data-square="${animateTo}"] .piece`);
      if (dest) {
        dest.style.transform = "scale(1.15)";
        requestAnimationFrame(() => {
          dest.style.transition = "transform 0.18s ease-out";
          dest.style.transform = "scale(1)";
        });
      }
    }

    updateTurnUI();
    updateCaptured();
    saveGameState();
  }

  function updateTurnUI() {
    if (game.game_over() || gameEnded) {
      turnIndicator.textContent = t("gameOver");
      return;
    }
    const side = game.turn() === "w" ? t("white") : t("black");
    const yours = game.turn() === myColor;
    turnIndicator.textContent = yours ? `${side} – ${t("yourTurn")}` : `${side} ${t("turnOf")}`;
  }

  function updateCaptured() {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    game.board().forEach(row => row.forEach(p => {
      if (p && p.type !== "k") counts[p.color][p.type]++;
    }));
    const order = ["q", "r", "b", "n", "p"];
    let htmlW = "", htmlB = "";
    order.forEach(tpe => {
      const missingW = start[tpe] - counts.w[tpe];
      const missingB = start[tpe] - counts.b[tpe];
      for (let i = 0; i < missingB; i++) htmlW += `<span class="cap-b">${PIECES["b" + tpe.toUpperCase()]}</span>`;
      for (let i = 0; i < missingW; i++) htmlB += `<span class="cap-w">${PIECES["w" + tpe.toUpperCase()]}</span>`;
    });
    $("captured-white").innerHTML = htmlW;
    $("captured-black").innerHTML = htmlB;
  }

  // ---------- Pointer / Drag ----------
  function squareFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const sq = el.closest(".square");
    return sq ? sq.dataset.square : null;
  }

  function onPointerDown(e) {
    if (game.game_over() || gameEnded) return;
    if (game.turn() !== myColor) return;

    const sq = e.currentTarget.dataset.square;
    const piece = game.get(sq);
    if (!piece || piece.color !== myColor) {
      if (selectedSquare) tryMoveTo(sq);
      return;
    }

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerId = e.pointerId;
    dragFrom = sq;
    isDragging = false;
    selectedSquare = sq;
    renderBoard();

    const startX = e.clientX, startY = e.clientY;

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (!isDragging) {
        const dx = ev.clientX - startX, dy = ev.clientY - startY;
        if (dx * dx + dy * dy < 36) return;
        isDragging = true;
        startDragGhost(sq, ev.clientX, ev.clientY);
        const fromEl = boardEl.querySelector(`[data-square="${sq}"]`);
        if (fromEl) fromEl.classList.add("dragging");
      }
      if (dragGhost) {
        dragGhost.style.left = ev.clientX + "px";
        dragGhost.style.top = ev.clientY + "px";
      }
    };

    const onUp = (ev) => {
      if (ev.pointerId !== pointerId) return;
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointercancel", onUp);
      try { e.currentTarget.releasePointerCapture(e.pointerId); } catch (_) {}

      if (isDragging) {
        const target = squareFromPoint(ev.clientX, ev.clientY);
        endDragGhost();
        if (target && target !== dragFrom) tryMoveTo(target);
        else {
          selectedSquare = dragFrom;
          renderBoard();
        }
      }
      isDragging = false;
      dragFrom = null;
      pointerId = null;
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  }

  function startDragGhost(sq, x, y) {
    endDragGhost();
    const piece = game.get(sq);
    if (!piece) return;
    const key = piece.color + piece.type.toUpperCase();
    dragGhost = document.createElement("div");
    dragGhost.className = "drag-ghost " + (piece.color === "w" ? "white" : "black");
    dragGhost.textContent = PIECES[key];
    dragGhost.style.left = x + "px";
    dragGhost.style.top = y + "px";
    document.body.appendChild(dragGhost);
  }

  function endDragGhost() {
    if (dragGhost) { dragGhost.remove(); dragGhost = null; }
    boardEl.querySelectorAll(".dragging").forEach(el => el.classList.remove("dragging"));
  }

  function tryMoveTo(to) {
    if (!selectedSquare) return;
    const from = selectedSquare;
    const moves = game.moves({ square: from, verbose: true });
    const move = moves.find(m => m.to === to);
    if (move) {
      if (move.flags.includes("p")) {
        pendingPromotion = { from, to };
        promotionModal.classList.remove("hidden");
        return;
      }
      doMove(from, to, "q");
    } else {
      const p = game.get(to);
      if (p && p.color === myColor) selectedSquare = to;
      else selectedSquare = null;
      renderBoard();
    }
  }

  function doMove(from, to, promotion = "q") {
    const move = game.move({ from, to, promotion });
    if (!move) return false;
    selectedSquare = null;
    lastMove = { from, to };
    renderBoard(from, to);
    send({ type: "move", from, to, promotion, fen: game.fen() });
    checkGameOver();
    return true;
  }

  function applyRemoteMove(data) {
    if (game.turn() === myColor) return;
    const move = game.move({ from: data.from, to: data.to, promotion: data.promotion || "q" });
    if (move) {
      lastMove = { from: data.from, to: data.to };
      selectedSquare = null;
      renderBoard(data.from, data.to);
      checkGameOver();
    } else if (data.fen) {
      game.load(data.fen);
      lastMove = { from: data.from, to: data.to };
      renderBoard();
      checkGameOver();
    }
  }

  function checkGameOver() {
    if (game.in_checkmate()) {
      const winner = game.turn() === "w" ? t("black") : t("white");
      showGameOver(`${t("mate")} ${winner} ${t("wins")}`);
    } else if (game.in_stalemate()) {
      showGameOver(t("stalemate"));
    } else if (game.in_draw()) {
      showGameOver(t("draw"));
    }
  }

  function showGameOver(text) {
    gameEnded = true;
    gameOverText.textContent = text;
    gameOverEl.classList.remove("hidden");
    addChat(text, "system");
    clearGameState();
  }

  // ---------- PeerJS ----------
  function createPeer(id) {
    peer = new Peer(id, {
      debug: 1,
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" }
        ]
      }
    });

    peer.on("open", () => {
      setStatus("status-lobby", t("waiting"));
      updateConnectionUI("connecting");
    });

    peer.on("connection", (c) => {
      // Allow rejoin: if previous conn closed, accept new one
      if (conn && conn.open) {
        c.close();
        return;
      }
      setupConnection(c);
    });

    peer.on("error", (err) => {
      console.error("Peer error:", err);
      if (err.type === "peer-unavailable") {
        setStatus("status-start", t("codeNotFound"));
      } else if (err.type === "unavailable-id") {
        // Host rejoin: ID still held by previous peer instance – try without fixed id recovery
        setStatus("status-lobby", "ID busy – try again");
      } else {
        setStatus("status-lobby", "Error: " + (err.type || ""));
        updateConnectionUI("offline");
      }
    });

    peer.on("disconnected", () => {
      updateConnectionUI("connecting");
      setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500);
    });
  }

  function setupConnection(c) {
    conn = c;
    updateConnectionUI("connecting");

    conn.on("open", () => {
      updateConnectionUI("online");
      reconnectAttempts = 0;
      flushQueue();

      if (isHost) {
        send({
          type: "init",
          color: "b",
          fen: game.fen(),
          lastMove,
          ended: gameEnded
        });
        myColor = "w";
        boardFlipped = false;
        showScreen("game-screen");
        renderBoard();
        addChat(t("connectedW"), "system");
      } else {
        showScreen("game-screen");
        addChat(t("connectedB"), "system");
      }
    });

    conn.on("data", (data) => {
      if (!data || !data.type) return;
      switch (data.type) {
        case "init":
          myColor = data.color || "b";
          if (data.fen) game.load(data.fen);
          if (data.lastMove) lastMove = data.lastMove;
          gameEnded = !!data.ended;
          boardFlipped = myColor === "b";
          renderBoard();
          if (gameEnded) {
            gameOverEl.classList.remove("hidden");
          } else {
            addChat(t("rejoin"), "system");
          }
          break;
        case "move":
          applyRemoteMove(data);
          break;
        case "chat":
          addChat(data.text, "them", true);
          break;
        case "resign":
          showGameOver(t("resignOpp"));
          break;
        case "newgame":
          game.reset();
          lastMove = null;
          selectedSquare = null;
          gameEnded = false;
          gameOverEl.classList.add("hidden");
          renderBoard();
          addChat(t("newGameStarted"), "system");
          break;
        case "sync":
          if (data.fen) {
            game.load(data.fen);
            lastMove = data.lastMove || null;
            gameEnded = !!data.ended;
            renderBoard();
          }
          break;
      }
    });

    conn.on("close", () => {
      updateConnectionUI("offline");
      addChat(t("disconnected"), "system");
      tryReconnect();
    });

    conn.on("error", () => updateConnectionUI("offline"));
  }

  function tryReconnect() {
    if (gameEnded) return;
    if (reconnectAttempts > 10) {
      addChat(t("lost"), "system");
      return;
    }
    reconnectAttempts++;
    updateConnectionUI("connecting");
    setTimeout(() => {
      if (!peer || peer.destroyed) return;
      if (isHost) {
        addChat(t("reconnectWait"), "system");
      } else {
        const newConn = peer.connect(sessionCode, { reliable: true });
        setupConnection(newConn);
      }
    }, 2000 + reconnectAttempts * 600);
  }

  // ---------- UI ----------
  $("btn-create").addEventListener("click", () => {
    isHost = true;
    gameEnded = false;
    game = new Chess();
    lastMove = null;
    sessionCode = generateCode();
    $("session-code").textContent = sessionCode;
    showScreen("lobby-screen");
    setStatus("status-lobby", t("connecting"));
    createPeer(sessionCode);
  });

  $("btn-join").addEventListener("click", () => {
    const code = $("join-code").value.trim().toUpperCase();
    if (code.length < 4) {
      setStatus("status-start", t("enterCode"));
      return;
    }
    isHost = false;
    sessionCode = code;
    gameEnded = false;
    setStatus("status-start", t("connecting"));

    // Try restore local state (for display until sync)
    const saved = loadGameState(code);
    if (saved && !saved.ended) {
      try { game.load(saved.fen); lastMove = saved.lastMove; } catch (_) {}
    }

    peer = new Peer({
      debug: 1,
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" }
        ]
      }
    });

    peer.on("open", () => {
      const c = peer.connect(sessionCode, { reliable: true });
      setupConnection(c);
    });

    peer.on("error", (err) => {
      console.error(err);
      setStatus("status-start", t("codeNotFound"));
      updateConnectionUI("offline");
    });

    peer.on("disconnected", () => {
      updateConnectionUI("connecting");
      setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500);
    });
  });

  $("join-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("btn-join").click();
  });

  $("btn-copy-code").addEventListener("click", () => {
    navigator.clipboard.writeText(sessionCode).then(() => setStatus("status-lobby", t("codeCopied")));
  });

  $("btn-copy-link").addEventListener("click", () => {
    const url = location.origin + location.pathname + "?code=" + sessionCode;
    navigator.clipboard.writeText(url).then(() => setStatus("status-lobby", t("linkCopied")));
  });

  $("btn-cancel").addEventListener("click", () => {
    if (peer) peer.destroy();
    peer = null;
    conn = null;
    showScreen("start-screen");
  });

  $("btn-flip").addEventListener("click", () => {
    boardFlipped = !boardFlipped;
    renderBoard();
  });

  $("btn-resign").addEventListener("click", () => {
    if (confirm("OK?")) {
      send({ type: "resign" });
      showGameOver(t("resignYou"));
    }
  });

  $("btn-new-game").addEventListener("click", () => {
    game.reset();
    lastMove = null;
    selectedSquare = null;
    gameEnded = false;
    gameOverEl.classList.add("hidden");
    renderBoard();
    send({ type: "newgame" });
    addChat(t("newGameStarted"), "system");
  });

  $("btn-back-home").addEventListener("click", () => {
    if (peer) peer.destroy();
    location.href = location.pathname;
  });

  // Chat toggle / minimize
  function setChatOpen(open) {
    if (open) {
      gameScreen.classList.remove("chat-min");
      $("chat-panel").classList.add("chat-open");
    } else {
      gameScreen.classList.add("chat-min");
      $("chat-panel").classList.remove("chat-open");
    }
  }

  $("btn-toggle-chat").addEventListener("click", () => {
    setChatOpen(gameScreen.classList.contains("chat-min"));
  });
  $("btn-minimize-chat").addEventListener("click", () => setChatOpen(false));

  // Chat send
  $("btn-send").addEventListener("click", sendChat);
  chatInput.addEventListener("keydown", (e) => { if (e.key === "Enter") sendChat(); });

  function sendChat() {
    const text = chatInput.value.trim();
    if (!text) return;
    addChat(text, "me");
    send({ type: "chat", text });
    chatInput.value = "";
    emojiPicker.classList.add("hidden");
  }

  $("btn-emoji").addEventListener("click", () => emojiPicker.classList.toggle("hidden"));
  emojiPicker.addEventListener("click", (e) => {
    if (e.target.dataset.emoji) {
      chatInput.value += e.target.dataset.emoji;
      chatInput.focus();
    }
  });

  promotionModal.addEventListener("click", (e) => {
    if (e.target.dataset.piece && pendingPromotion) {
      doMove(pendingPromotion.from, pendingPromotion.to, e.target.dataset.piece);
      pendingPromotion = null;
      promotionModal.classList.add("hidden");
    }
  });

  // Settings
  $("btn-settings").addEventListener("click", (e) => {
    e.stopPropagation();
    settingsMenu.classList.toggle("hidden");
  });
  document.addEventListener("click", (e) => {
    if (!settingsMenu.contains(e.target) && e.target !== $("btn-settings")) {
      settingsMenu.classList.add("hidden");
    }
  });

  $("set-lang").value = lang;
  $("set-lang").addEventListener("change", () => {
    lang = $("set-lang").value;
    localStorage.setItem("chess_lang", lang);
    applyI18n();
    updateTurnUI();
  });

  // Background color
  const savedBg = localStorage.getItem("chess_bgcolor");
  if (savedBg) {
    document.documentElement.style.setProperty("--bg", savedBg);
    document.body.style.backgroundColor = savedBg;
    $("set-bgcolor").value = savedBg;
  }
  $("set-bgcolor").addEventListener("input", () => {
    const c = $("set-bgcolor").value;
    document.documentElement.style.setProperty("--bg", c);
    document.body.style.backgroundColor = c;
    document.body.style.backgroundImage = "none";
    localStorage.setItem("chess_bgcolor", c);
    localStorage.removeItem("chess_bgimage");
  });

  // Background image
  const savedImg = localStorage.getItem("chess_bgimage");
  if (savedImg) {
    document.body.style.backgroundImage = `url(${savedImg})`;
  }
  $("set-bgimage").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const data = reader.result;
      document.body.style.backgroundImage = `url(${data})`;
      try { localStorage.setItem("chess_bgimage", data); } catch (_) {}
    };
    reader.readAsDataURL(file);
  });
  $("btn-clear-bg").addEventListener("click", () => {
    document.body.style.backgroundImage = "none";
    localStorage.removeItem("chess_bgimage");
  });

  // URL code
  function checkUrlCode() {
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    if (code) {
      $("join-code").value = code.toUpperCase();
      setTimeout(() => $("btn-join").click(), 350);
    }
  }

  applyI18n();
  checkUrlCode();

  let lastTouch = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouch <= 300) e.preventDefault();
    lastTouch = now;
  }, { passive: false });

})();
