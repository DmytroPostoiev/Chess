/* ===== Schach P2P – Session Code ===== */
(function () {
  "use strict";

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

  // Drag state
  let dragFrom = null;
  let dragGhost = null;
  let isDragging = false;
  let pointerId = null;

  // Unicode pieces (same symbols; color via CSS)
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

  function addChat(text, type = "system") {
    const div = document.createElement("div");
    div.className = "chat-msg " + type;
    div.textContent = text;
    chatMessages.appendChild(div);
    chatMessages.scrollTop = chatMessages.scrollHeight;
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

  // ---------- Board Rendering ----------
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
        if (lastMove && (lastMove.from === sq || lastMove.to === sq)) {
          div.classList.add("last-move");
        }
        if (piece && piece.type === "k" && game.in_check() && piece.color === game.turn()) {
          div.classList.add("check");
        }

        if (piece) {
          const key = piece.color + piece.type.toUpperCase();
          const span = document.createElement("span");
          span.className = "piece " + (piece.color === "w" ? "white" : "black");
          span.textContent = PIECES[key];
          span.dataset.color = piece.color;
          div.appendChild(span);
          div.classList.add("has-piece");
        }

        if (selectedSquare) {
          const moves = game.moves({ square: selectedSquare, verbose: true });
          if (moves.some(m => m.to === sq)) {
            div.classList.add("possible");
          }
        }

        // Pointer events for click + drag (mouse & touch)
        div.addEventListener("pointerdown", onPointerDown);
        boardEl.appendChild(div);
      }
    }

    updateTurnUI();
    updateCaptured();
  }

  function updateTurnUI() {
    if (game.game_over()) {
      turnIndicator.textContent = "Spiel beendet";
      return;
    }
    const turn = game.turn() === "w" ? "Weiß" : "Schwarz";
    const yours = game.turn() === myColor;
    turnIndicator.textContent = yours ? `${turn} – du bist dran` : `${turn} am Zug`;
  }

  function updateCaptured() {
    const start = { p: 8, n: 2, b: 2, r: 2, q: 1 };
    const counts = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
    game.board().forEach(row => row.forEach(p => {
      if (p && p.type !== "k") counts[p.color][p.type]++;
    }));
    const order = ["q", "r", "b", "n", "p"];
    let htmlW = "", htmlB = "";
    order.forEach(t => {
      const missingW = start[t] - counts.w[t];
      const missingB = start[t] - counts.b[t];
      for (let i = 0; i < missingB; i++) {
        htmlW += `<span class="cap-b">${PIECES["b" + t.toUpperCase()]}</span>`;
      }
      for (let i = 0; i < missingW; i++) {
        htmlB += `<span class="cap-w">${PIECES["w" + t.toUpperCase()]}</span>`;
      }
    });
    $("captured-white").innerHTML = htmlW;
    $("captured-black").innerHTML = htmlB;
  }

  // ---------- Pointer / Drag (Maus + Touch) ----------
  function squareFromPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const sq = el.closest(".square");
    return sq ? sq.dataset.square : null;
  }

  function onPointerDown(e) {
    if (game.game_over()) return;
    if (game.turn() !== myColor) return;

    const sq = e.currentTarget.dataset.square;
    const piece = game.get(sq);
    if (!piece || piece.color !== myColor) {
      // click empty or opponent → try move if selected
      if (selectedSquare) {
        tryMoveTo(sq);
      }
      return;
    }

    // Own piece: start potential drag or select
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerId = e.pointerId;
    dragFrom = sq;
    isDragging = false;

    // Select immediately (for click-to-move)
    selectedSquare = sq;
    renderBoard();

    const onMove = (ev) => {
      if (ev.pointerId !== pointerId) return;
      if (!isDragging) {
        // threshold so small movements still count as click
        const dx = ev.clientX - e.clientX;
        const dy = ev.clientY - e.clientY;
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

      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch (_) {}

      if (isDragging) {
        const target = squareFromPoint(ev.clientX, ev.clientY);
        endDragGhost();
        if (target && target !== dragFrom) {
          tryMoveTo(target);
        } else {
          // dropped on same square → keep selection
          selectedSquare = dragFrom;
          renderBoard();
        }
      } else {
        // pure click – already selected, second click handled on next down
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
    if (dragGhost) {
      dragGhost.remove();
      dragGhost = null;
    }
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
      // invalid – deselect or select new own piece
      const p = game.get(to);
      if (p && p.color === myColor) {
        selectedSquare = to;
      } else {
        selectedSquare = null;
      }
      renderBoard();
    }
  }

  // ---------- Move Logic ----------
  function doMove(from, to, promotion = "q") {
    const move = game.move({ from, to, promotion });
    if (!move) return false;

    selectedSquare = null;
    lastMove = { from, to };
    renderBoard();

    send({
      type: "move",
      from,
      to,
      promotion,
      fen: game.fen()
    });

    checkGameOver();
    return true;
  }

  function applyRemoteMove(data) {
    if (game.turn() === myColor) return;

    const move = game.move({
      from: data.from,
      to: data.to,
      promotion: data.promotion || "q"
    });

    if (move) {
      lastMove = { from: data.from, to: data.to };
      selectedSquare = null;
      renderBoard();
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
      const winner = game.turn() === "w" ? "Schwarz" : "Weiß";
      showGameOver(`Schachmatt! ${winner} gewinnt`);
    } else if (game.in_stalemate()) {
      showGameOver("Patt – Unentschieden");
    } else if (game.in_threefold_repetition()) {
      showGameOver("Dreifache Stellungswiederholung");
    } else if (game.insufficient_material()) {
      showGameOver("Unzureichendes Material");
    } else if (game.in_draw()) {
      showGameOver("Unentschieden");
    }
  }

  function showGameOver(text) {
    gameOverText.textContent = text;
    gameOverEl.classList.remove("hidden");
    addChat(text, "system");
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
      setStatus("status-lobby", "Code bereit – warte auf Mitspieler…");
      updateConnectionUI("connecting");
    });

    peer.on("connection", (c) => {
      if (conn && conn.open) {
        c.close();
        return;
      }
      setupConnection(c);
    });

    peer.on("error", (err) => {
      console.error("Peer error:", err);
      if (err.type === "peer-unavailable") {
        setStatus("status-start", "Code nicht gefunden oder abgelaufen");
        setStatus("status-lobby", "Verbindungsfehler – versuche neu");
      } else if (err.type === "unavailable-id") {
        sessionCode = generateCode();
        $("session-code").textContent = sessionCode;
        peer.destroy();
        createPeer(sessionCode);
      } else {
        setStatus("status-lobby", "Fehler: " + (err.message || err.type));
        updateConnectionUI("offline");
      }
    });

    peer.on("disconnected", () => {
      updateConnectionUI("connecting");
      setTimeout(() => {
        if (peer && !peer.destroyed) peer.reconnect();
      }, 1500);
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
        send({ type: "init", color: "b", fen: game.fen() });
        myColor = "w";
        boardFlipped = false;
        showScreen("game-screen");
        renderBoard();
        addChat("Gegner verbunden! Du spielst Weiß.", "system");
      } else {
        showScreen("game-screen");
        addChat("Verbunden! Du spielst Schwarz.", "system");
      }
    });

    conn.on("data", (data) => {
      if (!data || !data.type) return;

      switch (data.type) {
        case "init":
          myColor = data.color || "b";
          if (data.fen) game.load(data.fen);
          boardFlipped = myColor === "b";
          renderBoard();
          break;
        case "move":
          applyRemoteMove(data);
          break;
        case "chat":
          addChat(data.text, "them");
          break;
        case "resign":
          showGameOver("Gegner hat aufgegeben – du gewinnst!");
          break;
        case "newgame":
          game.reset();
          lastMove = null;
          selectedSquare = null;
          gameOverEl.classList.add("hidden");
          renderBoard();
          addChat("Neues Spiel gestartet", "system");
          break;
        case "sync":
          if (data.fen) {
            game.load(data.fen);
            lastMove = data.lastMove || null;
            renderBoard();
          }
          break;
      }
    });

    conn.on("close", () => {
      updateConnectionUI("offline");
      addChat("Verbindung unterbrochen – versuche neu…", "system");
      tryReconnect();
    });

    conn.on("error", () => {
      updateConnectionUI("offline");
    });
  }

  function tryReconnect() {
    if (reconnectAttempts > 8) {
      addChat("Verbindung dauerhaft verloren. Seite neu laden und Code erneut teilen.", "system");
      return;
    }
    reconnectAttempts++;
    updateConnectionUI("connecting");

    setTimeout(() => {
      if (!peer || peer.destroyed) return;
      if (isHost) {
        addChat("Warte auf erneute Verbindung…", "system");
      } else {
        const newConn = peer.connect(sessionCode, { reliable: true });
        setupConnection(newConn);
      }
    }, 2000 + reconnectAttempts * 800);
  }

  // ---------- UI Actions ----------
  $("btn-create").addEventListener("click", () => {
    isHost = true;
    sessionCode = generateCode();
    $("session-code").textContent = sessionCode;
    showScreen("lobby-screen");
    setStatus("status-lobby", "Verbinde mit Server…");
    createPeer(sessionCode);
  });

  $("btn-join").addEventListener("click", () => {
    const code = $("join-code").value.trim().toUpperCase();
    if (code.length < 4) {
      setStatus("status-start", "Bitte gültigen Code eingeben");
      return;
    }
    isHost = false;
    sessionCode = code;
    setStatus("status-start", "Verbinde…");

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
      setStatus("status-start", "Verbindungsfehler: " + (err.type || err.message));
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
    navigator.clipboard.writeText(sessionCode).then(() => {
      setStatus("status-lobby", "Code kopiert!");
    });
  });

  $("btn-copy-link").addEventListener("click", () => {
    const url = location.origin + location.pathname + "?code=" + sessionCode;
    navigator.clipboard.writeText(url).then(() => {
      setStatus("status-lobby", "Link kopiert! Sende ihn an den Mitspieler.");
    });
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
    if (confirm("Wirklich aufgeben?")) {
      send({ type: "resign" });
      showGameOver("Du hast aufgegeben");
    }
  });

  $("btn-new-game").addEventListener("click", () => {
    game.reset();
    lastMove = null;
    selectedSquare = null;
    gameOverEl.classList.add("hidden");
    renderBoard();
    send({ type: "newgame" });
    addChat("Neues Spiel gestartet", "system");
  });

  $("btn-back-home").addEventListener("click", () => {
    if (peer) peer.destroy();
    location.reload();
  });

  // Chat
  $("btn-send").addEventListener("click", sendChat);
  chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") sendChat();
  });

  function sendChat() {
    const text = chatInput.value.trim();
    if (!text) return;
    addChat(text, "me");
    send({ type: "chat", text });
    chatInput.value = "";
    emojiPicker.classList.add("hidden");
  }

  $("btn-emoji").addEventListener("click", () => {
    emojiPicker.classList.toggle("hidden");
  });

  emojiPicker.addEventListener("click", (e) => {
    if (e.target.dataset.emoji) {
      chatInput.value += e.target.dataset.emoji;
      chatInput.focus();
    }
  });

  // Promotion
  promotionModal.addEventListener("click", (e) => {
    if (e.target.dataset.piece && pendingPromotion) {
      doMove(pendingPromotion.from, pendingPromotion.to, e.target.dataset.piece);
      pendingPromotion = null;
      promotionModal.classList.add("hidden");
    }
  });

  // URL param
  function checkUrlCode() {
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    if (code) {
      $("join-code").value = code.toUpperCase();
      setTimeout(() => $("btn-join").click(), 400);
    }
  }

  checkUrlCode();

  // Prevent double-tap zoom on iOS
  let lastTouch = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouch <= 300) e.preventDefault();
    lastTouch = now;
  }, { passive: false });

})();
