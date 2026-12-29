/* ===== Chess P2P – 3D Board ===== */
(function () {
  "use strict";

  const I18N = {
    de: {
      title: "Schach", create: "Spiel starten", join: "Beitreten", continue: "Weiter spielen",
      waiting: "Warten…", copyCode: "Code", copyLink: "Link", cancel: "✕",
      chat: "Chat", newGame: "Neues Spiel", home: "Home", ok: "OK",
      lang: "Sprache", bgColor: "Hintergrund", bgImage: "Bild", clearBg: "Entfernen",
      perspective: "3D-Brett", yourName: "Dein Name", yourTurn: "Du bist dran",
      white: "Weiß", black: "Schwarz", connected: "Verbunden", disconnected: "Offline",
      mate: "Schachmatt!", wins: "gewinnt", stalemate: "Patt", draw: "Remis",
      resignYou: "Aufgegeben", resignOpp: "Gegner aufgegeben",
      saved: "Gespeichert", codeCopied: "Code kopiert", linkCopied: "Link kopiert",
      codeNotFound: "Code nicht gefunden", enterCode: "Code eingeben",
      connecting: "Verbinde…", nameSet: "Name gesetzt", lastMove: "Zug"
    },
    en: {
      title: "Chess", create: "Start game", join: "Join", continue: "Continue",
      waiting: "Waiting…", copyCode: "Code", copyLink: "Link", cancel: "✕",
      chat: "Chat", newGame: "New game", home: "Home", ok: "OK",
      lang: "Language", bgColor: "Background", bgImage: "Image", clearBg: "Remove",
      perspective: "3D board", yourName: "Your name", yourTurn: "Your turn",
      white: "White", black: "Black", connected: "Connected", disconnected: "Offline",
      mate: "Checkmate!", wins: "wins", stalemate: "Stalemate", draw: "Draw",
      resignYou: "Resigned", resignOpp: "Opponent resigned",
      saved: "Saved", codeCopied: "Code copied", linkCopied: "Link copied",
      codeNotFound: "Code not found", enterCode: "Enter code",
      connecting: "Connecting…", nameSet: "Name set", lastMove: "Move"
    },
    ru: {
      title: "Шахматы", create: "Начать", join: "Войти", continue: "Продолжить",
      waiting: "Ожидание…", copyCode: "Код", copyLink: "Ссылка", cancel: "✕",
      chat: "Чат", newGame: "Новая игра", home: "Домой", ok: "OK",
      lang: "Язык", bgColor: "Фон", bgImage: "Картинка", clearBg: "Убрать",
      perspective: "3D-доска", yourName: "Ваше имя", yourTurn: "Ваш ход",
      white: "Белые", black: "Чёрные", connected: "Подключено", disconnected: "Офлайн",
      mate: "Мат!", wins: "победили", stalemate: "Пат", draw: "Ничья",
      resignYou: "Вы сдались", resignOpp: "Соперник сдался",
      saved: "Сохранено", codeCopied: "Код скопирован", linkCopied: "Ссылка скопирована",
      codeNotFound: "Код не найден", enterCode: "Введите код",
      connecting: "Подключение…", nameSet: "Имя задано", lastMove: "Ход"
    },
    uk: {
      title: "Шахи", create: "Почати", join: "Увійти", continue: "Продовжити",
      waiting: "Очікування…", copyCode: "Код", copyLink: "Посилання", cancel: "✕",
      chat: "Чат", newGame: "Нова гра", home: "Додому", ok: "OK",
      lang: "Мова", bgColor: "Фон", bgImage: "Зображення", clearBg: "Прибрати",
      perspective: "3D-дошка", yourName: "Ваше ім'я", yourTurn: "Ваш хід",
      white: "Білі", black: "Чорні", connected: "Підключено", disconnected: "Офлайн",
      mate: "Мат!", wins: "перемогли", stalemate: "Пат", draw: "Нічия",
      resignYou: "Ви здалися", resignOpp: "Суперник здався",
      saved: "Збережено", codeCopied: "Код скопійовано", linkCopied: "Посилання скопійовано",
      codeNotFound: "Код не знайдено", enterCode: "Введіть код",
      connecting: "Підключення…", nameSet: "Ім'я задано", lastMove: "Хід"
    }
  };

  let lang = localStorage.getItem("chess_lang") || "de";
  function t(k) { return (I18N[lang] && I18N[lang][k]) || I18N.de[k] || k; }
  function applyI18n() {
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const k = el.getAttribute("data-i18n");
      if (k) el.textContent = t(k);
    });
    document.documentElement.lang = lang;
  }

  let game = new Chess();
  let peer = null, conn = null;
  let isHost = false, myColor = "w";
  let selectedSquare = null, lastMove = null, boardFlipped = false;
  let pendingPromotion = null, reconnectAttempts = 0;
  let sessionCode = "", gameEnded = false, moveQueue = [];
  let myName = localStorage.getItem("chess_myname") || "";
  let oppName = "";
  let lastMoveBy = null; // "me" | "opp" | color
  let lastMoveSan = "";
  let dragFrom = null, dragGhost = null, isDragging = false, pointerId = null;
  let toastTimer = null;

  const PIECES = {
    wK: "♔", wQ: "♕", wR: "♖", wB: "♗", wN: "♘", wP: "♙",
    bK: "♚", bQ: "♛", bR: "♜", bB: "♝", bN: "♞", bP: "♟"
  };

  const $ = (id) => document.getElementById(id);
  const startScreen = $("start-screen");
  const lobbyScreen = $("lobby-screen");
  const gameScreen = $("game-screen");
  const boardEl = $("board");
  const chatMessages = $("chat-messages");
  const chatInput = $("chat-input");
  const emojiPicker = $("emoji-picker");
  const gameOverEl = $("game-over");
  const gameOverText = $("game-over-text");
  const promotionModal = $("promotion-modal");
  const settingsMenu = $("settings-menu");
  const chatPanel = $("chat-panel");
  const nameModal = $("name-modal");
  const toastEl = $("toast");
  const lastMoveBar = $("last-move-bar");
  const lastMoveText = $("last-move-text");

  function toast(msg, ms) {
    if (!msg) return;
    clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden", "fade-out");
    toastTimer = setTimeout(() => {
      toastEl.classList.add("fade-out");
      setTimeout(() => toastEl.classList.add("hidden"), 350);
    }, ms || 1600);
  }

  let audioCtx = null;
  function playNotifySound() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.frequency.setValueAtTime(880, audioCtx.currentTime);
      o.frequency.exponentialRampToValueAtTime(440, audioCtx.currentTime + 0.08);
      g.gain.setValueAtTime(0.12, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
      o.start(); o.stop(audioCtx.currentTime + 0.13);
    } catch (_) {}
  }

  function saveSession() {
    if (!sessionCode) return;
    try {
      const data = {
        code: sessionCode, fen: game.fen(), lastMove, myColor, isHost,
        ended: gameEnded, myName, oppName, lastMoveBy, lastMoveSan, ts: Date.now()
      };
      localStorage.setItem("chess_save", JSON.stringify(data));
      localStorage.setItem("chess_session_" + sessionCode, JSON.stringify(data));
    } catch (_) {}
  }

  function loadSave() {
    try {
      const raw = localStorage.getItem("chess_save");
      if (!raw) return null;
      const d = JSON.parse(raw);
      if (d.ended) return null;
      return d;
    } catch (_) { return null; }
  }

  function generateCode() {
    const c = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 6; i++) s += c[Math.floor(Math.random() * c.length)];
    return s;
  }

  function showScreen(id) {
    [startScreen, lobbyScreen, gameScreen].forEach(s => s.classList.add("hidden"));
    $(id).classList.remove("hidden");
    const inGame = id === "game-screen";
    $("btn-chat").classList.toggle("hidden", !inGame);
    $("btn-save").classList.toggle("hidden", !inGame);
  }

  function addChat(text, type, sound) {
    const d = document.createElement("div");
    d.className = "chat-msg " + type;
    d.textContent = text;
    chatMessages.appendChild(d);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    if (sound && type === "them") playNotifySound();
  }

  function send(data) {
    if (conn && conn.open) { conn.send(data); return true; }
    if (data.type === "move") moveQueue.push(data);
    return false;
  }

  function flushQueue() {
    while (moveQueue.length && conn && conn.open) conn.send(moveQueue.shift());
  }

  function updateLastMoveUI() {
    if (!lastMove || !lastMoveSan) {
      lastMoveBar.classList.add("hidden");
      return;
    }
    const who = lastMoveBy === "me"
      ? (myName || t("white"))
      : (oppName || (lastMoveBy === "w" ? t("white") : t("black")));
    lastMoveText.textContent = who + ": " + lastMoveSan;
    lastMoveBar.classList.remove("hidden");
  }

  function renderBoard() {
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
        if (lastMove) {
          if (lastMove.from === sq) div.classList.add("last-from");
          if (lastMove.to === sq) div.classList.add("last-to");
        }
        if (piece && piece.type === "k" && game.in_check() && piece.color === game.turn()) {
          div.classList.add("check");
        }

        // coordinate labels on edge
        if (!flipped) {
          if (rankIdx === 0) {
            const lab = document.createElement("span");
            lab.className = "sq-label file";
            lab.textContent = String.fromCharCode(97 + fileIdx);
            div.appendChild(lab);
          }
          if (fileIdx === 0) {
            const lab = document.createElement("span");
            lab.className = "sq-label rank";
            lab.textContent = String(rankIdx + 1);
            div.appendChild(lab);
          }
        } else {
          if (rankIdx === 7) {
            const lab = document.createElement("span");
            lab.className = "sq-label file";
            lab.textContent = String.fromCharCode(97 + fileIdx);
            div.appendChild(lab);
          }
          if (fileIdx === 7) {
            const lab = document.createElement("span");
            lab.className = "sq-label rank";
            lab.textContent = String(rankIdx + 1);
            div.appendChild(lab);
          }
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
    updateCaptured();
    updateLastMoveUI();
    saveSession();
  }

  function updateCaptured() {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    game.board().forEach(row => row.forEach(p => {
      if (p && p.type !== "k") counts[p.color][p.type]++;
    }));
    const order = ["q", "r", "b", "n", "p"];
    let htmlW = "", htmlB = "";
    order.forEach(tp => {
      for (let i = 0; i < start[tp] - counts.b[tp]; i++)
        htmlW += `<span class="cap-b">${PIECES["b" + tp.toUpperCase()]}</span>`;
      for (let i = 0; i < start[tp] - counts.w[tp]; i++)
        htmlB += `<span class="cap-w">${PIECES["w" + tp.toUpperCase()]}</span>`;
    });
    $("captured-white").innerHTML = htmlW;
    $("captured-black").innerHTML = htmlB;
  }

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
    const sx = e.clientX, sy = e.clientY;
    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (!isDragging) {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (dx * dx + dy * dy < 36) return;
        isDragging = true;
        startDragGhost(sq, ev.clientX, ev.clientY);
        const fe = boardEl.querySelector(`[data-square="${sq}"]`);
        if (fe) fe.classList.add("dragging");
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
        else { selectedSquare = dragFrom; renderBoard(); }
      }
      isDragging = false; dragFrom = null; pointerId = null;
    };
    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    document.addEventListener("pointercancel", onUp);
  }

  function startDragGhost(sq, x, y) {
    endDragGhost();
    const piece = game.get(sq);
    if (!piece) return;
    dragGhost = document.createElement("div");
    dragGhost.className = "drag-ghost " + (piece.color === "w" ? "white" : "black");
    dragGhost.textContent = PIECES[piece.color + piece.type.toUpperCase()];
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
      selectedSquare = (p && p.color === myColor) ? to : null;
      renderBoard();
    }
  }

  function doMove(from, to, promotion) {
    const move = game.move({ from, to, promotion: promotion || "q" });
    if (!move) return false;
    selectedSquare = null;
    lastMove = { from, to };
    lastMoveSan = move.san;
    lastMoveBy = "me";
    renderBoard();
    if (game.turn() === myColor) toast(t("yourTurn"), 1400);
    send({
      type: "move", from, to, promotion: promotion || "q",
      fen: game.fen(), san: move.san, by: myName || myColor
    });
    checkGameOver();
    return true;
  }

  function applyRemoteMove(data) {
    if (game.turn() === myColor) return;
    const move = game.move({ from: data.from, to: data.to, promotion: data.promotion || "q" });
    if (move) {
      lastMove = { from: data.from, to: data.to };
      lastMoveSan = data.san || move.san;
      lastMoveBy = "opp";
      selectedSquare = null;
      renderBoard();
      toast(t("yourTurn"), 1600);
      checkGameOver();
    } else if (data.fen) {
      game.load(data.fen);
      lastMove = { from: data.from, to: data.to };
      lastMoveSan = data.san || (data.from + "–" + data.to);
      lastMoveBy = "opp";
      renderBoard();
      checkGameOver();
    }
  }

  function checkGameOver() {
    if (game.in_checkmate()) {
      const winner = game.turn() === "w" ? t("black") : t("white");
      showGameOver(t("mate") + " " + winner + " " + t("wins"));
    } else if (game.in_stalemate()) showGameOver(t("stalemate"));
    else if (game.in_draw()) showGameOver(t("draw"));
  }

  function showGameOver(text) {
    gameEnded = true;
    gameOverText.textContent = text;
    gameOverEl.classList.remove("hidden");
    toast(text, 2500);
    saveSession();
  }

  function askName(cb) {
    if (myName) {
      $("name-badge").textContent = myName;
      $("name-badge").classList.remove("hidden");
      cb();
      return;
    }
    nameModal.classList.remove("hidden");
    $("name-input").value = "";
    $("name-input").focus();
    const done = () => {
      const n = $("name-input").value.trim().slice(0, 20);
      if (n) {
        myName = n;
        localStorage.setItem("chess_myname", myName);
        $("name-badge").textContent = myName;
        $("name-badge").classList.remove("hidden");
        toast(t("nameSet"), 1000);
      }
      nameModal.classList.add("hidden");
      cb();
    };
    $("btn-name-ok").onclick = done;
    $("name-input").onkeydown = (e) => { if (e.key === "Enter") done(); };
  }

  function createPeer(id) {
    peer = new Peer(id, {
      debug: 1,
      config: { iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:global.stun.twilio.com:3478" }
      ]}
    });
    peer.on("open", () => { $("status-lobby").textContent = t("waiting"); });
    peer.on("connection", (c) => {
      if (conn && conn.open) { c.close(); return; }
      setupConnection(c);
    });
    peer.on("error", (err) => {
      if (err.type === "peer-unavailable") $("status-start").textContent = t("codeNotFound");
      else if (err.type === "unavailable-id") {
        sessionCode = generateCode();
        $("session-code").textContent = sessionCode;
        peer.destroy();
        createPeer(sessionCode);
      }
    });
    peer.on("disconnected", () => {
      setTimeout(() => { if (peer && !peer.destroyed) peer.reconnect(); }, 1500);
    });
  }

  function setupConnection(c) {
    conn = c;
    conn.on("open", () => {
      reconnectAttempts = 0;
      flushQueue();
      toast(t("connected"), 1400);
      if (isHost) {
        send({ type: "init", color: "b", fen: game.fen(), lastMove, lastMoveSan, lastMoveBy, ended: gameEnded, name: myName });
        myColor = "w";
        boardFlipped = false;
        askName(() => {
          send({ type: "name", name: myName });
          showScreen("game-screen");
          renderBoard();
        });
      } else {
        askName(() => {
          send({ type: "name", name: myName });
          showScreen("game-screen");
        });
      }
    });
    conn.on("data", (data) => {
      if (!data || !data.type) return;
      switch (data.type) {
        case "init":
          myColor = data.color || "b";
          if (data.fen) game.load(data.fen);
          if (data.lastMove) lastMove = data.lastMove;
          if (data.lastMoveSan) lastMoveSan = data.lastMoveSan;
          if (data.lastMoveBy) lastMoveBy = data.lastMoveBy === "me" ? "opp" : "me";
          gameEnded = !!data.ended;
          if (data.name) {
            oppName = data.name;
            $("opp-badge").textContent = oppName;
            $("opp-badge").classList.remove("hidden");
          }
          boardFlipped = myColor === "b";
          renderBoard();
          if (gameEnded) gameOverEl.classList.remove("hidden");
          break;
        case "move":
          applyRemoteMove(data);
          break;
        case "chat":
          addChat((oppName ? oppName + ": " : "") + data.text, "them", true);
          break;
        case "name":
          oppName = data.name || "";
          if (oppName) {
            $("opp-badge").textContent = oppName;
            $("opp-badge").classList.remove("hidden");
          }
          break;
        case "resign":
          showGameOver(t("resignOpp"));
          break;
        case "newgame":
          game.reset(); lastMove = null; lastMoveSan = ""; lastMoveBy = null;
          selectedSquare = null; gameEnded = false;
          gameOverEl.classList.add("hidden");
          lastMoveBar.classList.add("hidden");
          renderBoard();
          break;
      }
    });
    conn.on("close", () => {
      toast(t("disconnected"), 2000);
      tryReconnect();
    });
  }

  function tryReconnect() {
    if (gameEnded || reconnectAttempts > 10) return;
    reconnectAttempts++;
    setTimeout(() => {
      if (!peer || peer.destroyed) return;
      if (!isHost) setupConnection(peer.connect(sessionCode, { reliable: true }));
    }, 2000 + reconnectAttempts * 500);
  }

  // UI
  $("btn-create").addEventListener("click", () => {
    isHost = true; gameEnded = false; game = new Chess();
    lastMove = null; lastMoveSan = ""; lastMoveBy = null;
    sessionCode = generateCode();
    $("session-code").textContent = sessionCode;
    showScreen("lobby-screen");
    $("status-lobby").textContent = t("connecting");
    createPeer(sessionCode);
  });

  $("btn-join").addEventListener("click", () => {
    const code = $("join-code").value.trim().toUpperCase();
    if (code.length < 4) { $("status-start").textContent = t("enterCode"); return; }
    isHost = false; sessionCode = code; gameEnded = false;
    $("status-start").textContent = t("connecting");
    peer = new Peer({
      debug: 1,
      config: { iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:global.stun.twilio.com:3478" }
      ]}
    });
    peer.on("open", () => setupConnection(peer.connect(sessionCode, { reliable: true })));
    peer.on("error", () => { $("status-start").textContent = t("codeNotFound"); });
  });

  $("join-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") $("btn-join").click();
  });

  const saved = loadSave();
  if (saved && saved.code) {
    $("btn-continue").classList.remove("hidden");
    $("btn-continue").addEventListener("click", () => {
      sessionCode = saved.code;
      try { game.load(saved.fen); } catch (_) {}
      lastMove = saved.lastMove;
      lastMoveSan = saved.lastMoveSan || "";
      lastMoveBy = saved.lastMoveBy;
      myColor = saved.myColor || "w";
      isHost = !!saved.isHost;
      myName = saved.myName || myName;
      oppName = saved.oppName || "";
      if (myName) {
        $("name-badge").textContent = myName;
        $("name-badge").classList.remove("hidden");
      }
      $("join-code").value = sessionCode;
      if (isHost) {
        $("session-code").textContent = sessionCode;
        showScreen("lobby-screen");
        createPeer(sessionCode);
      } else $("btn-join").click();
    });
  }

  $("btn-copy-code").addEventListener("click", () => {
    navigator.clipboard.writeText(sessionCode).then(() => toast(t("codeCopied")));
  });
  $("btn-copy-link").addEventListener("click", () => {
    const url = location.origin + location.pathname + "?code=" + sessionCode;
    navigator.clipboard.writeText(url).then(() => toast(t("linkCopied")));
  });
  $("btn-cancel").addEventListener("click", () => {
    if (peer) peer.destroy();
    peer = null; conn = null;
    showScreen("start-screen");
  });

  $("btn-flip").addEventListener("click", () => {
    boardFlipped = !boardFlipped;
    renderBoard();
  });
  $("btn-resign").addEventListener("click", () => {
    if (confirm("OK?")) { send({ type: "resign" }); showGameOver(t("resignYou")); }
  });
  $("btn-new-game").addEventListener("click", () => {
    game.reset(); lastMove = null; lastMoveSan = ""; lastMoveBy = null;
    selectedSquare = null; gameEnded = false;
    gameOverEl.classList.add("hidden");
    lastMoveBar.classList.add("hidden");
    renderBoard();
    send({ type: "newgame" });
  });
  $("btn-back-home").addEventListener("click", () => {
    if (peer) peer.destroy();
    location.href = location.pathname;
  });

  $("btn-save").addEventListener("click", () => { saveSession(); toast(t("saved"), 1400); });

  $("btn-chat").addEventListener("click", () => {
    chatPanel.classList.toggle("hidden");
    settingsMenu.classList.add("hidden");
  });
  $("btn-close-chat").addEventListener("click", () => chatPanel.classList.add("hidden"));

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
    if (e.target.dataset.emoji) { chatInput.value += e.target.dataset.emoji; chatInput.focus(); }
  });

  promotionModal.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-piece]");
    if (btn && pendingPromotion) {
      doMove(pendingPromotion.from, pendingPromotion.to, btn.dataset.piece);
      pendingPromotion = null;
      promotionModal.classList.add("hidden");
    }
  });

  $("btn-settings").addEventListener("click", (e) => {
    e.stopPropagation();
    settingsMenu.classList.toggle("hidden");
    chatPanel.classList.add("hidden");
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
    updateLastMoveUI();
  });

  // Perspective slider
  const perspSlider = $("set-perspective");
  const savedPersp = localStorage.getItem("chess_persp");
  if (savedPersp !== null) {
    perspSlider.value = savedPersp;
    document.documentElement.style.setProperty("--persp", savedPersp + "deg");
    if (+savedPersp === 0) document.body.classList.add("flat-board");
  }
  perspSlider.addEventListener("input", () => {
    const v = perspSlider.value;
    document.documentElement.style.setProperty("--persp", v + "deg");
    localStorage.setItem("chess_persp", v);
    document.body.classList.toggle("flat-board", +v === 0);
  });

  const savedBg = localStorage.getItem("chess_bgcolor");
  if (savedBg) {
    document.body.style.backgroundColor = savedBg;
    $("set-bgcolor").value = savedBg;
  }
  $("set-bgcolor").addEventListener("input", () => {
    const c = $("set-bgcolor").value;
    document.body.style.backgroundColor = c;
    document.body.style.backgroundImage = "none";
    localStorage.setItem("chess_bgcolor", c);
    localStorage.removeItem("chess_bgimage");
  });
  const savedImg = localStorage.getItem("chess_bgimage");
  if (savedImg) document.body.style.backgroundImage = `url(${savedImg})`;
  $("set-bgimage").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      document.body.style.backgroundImage = `url(${reader.result})`;
      try { localStorage.setItem("chess_bgimage", reader.result); } catch (_) {}
    };
    reader.readAsDataURL(file);
  });
  $("btn-clear-bg").addEventListener("click", () => {
    document.body.style.backgroundImage = "none";
    localStorage.removeItem("chess_bgimage");
  });

  if (myName) {
    $("name-badge").textContent = myName;
    $("name-badge").classList.remove("hidden");
  }

  const params = new URLSearchParams(location.search);
  const urlCode = params.get("code");
  if (urlCode) {
    $("join-code").value = urlCode.toUpperCase();
    setTimeout(() => $("btn-join").click(), 300);
  }

  applyI18n();

  let lastTouch = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouch <= 300) e.preventDefault();
    lastTouch = now;
  }, { passive: false });
})();
