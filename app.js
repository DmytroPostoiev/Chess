/* ===== Schach P2P – Session Code ===== */
(function () {
  "use strict";

  // ---------- State ----------
  let game = new Chess();
  let peer = null;
  let conn = null;
  let isHost = false;
  let myColor = "w";          // 'w' or 'b'
  let selectedSquare = null;
  let lastMove = null;
  let boardFlipped = false;   // visual only
  let pendingPromotion = null;
  let reconnectAttempts = 0;
  let sessionCode = "";
  let isConnected = false;
  let moveQueue = [];         // for brief disconnects

  // Unicode pieces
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
    // Queue for later if brief disconnect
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
    // flipped = true means we show from Black's perspective (a1 bottom-right)
    const flipped = boardFlipped || myColor === "b";

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 8; col++) {
        // visual row/col → algebraic
        const fileIdx = flipped ? 7 - col : col;
        const rankIdx = flipped ? row : 7 - row; // 0 = rank 1 when flipped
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
          span.className = "piece";
          span.textContent = PIECES[key];
          div.appendChild(span);
          div.classList.add("has-piece");
        }

        if (selectedSquare) {
          const moves = game.moves({ square: selectedSquare, verbose: true });
          if (moves.some(m => m.to === sq)) {
            div.classList.add("possible");
          }
        }

        div.addEventListener("click", () => onSquareClick(sq));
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
    const yours = (game.turn() === myColor);
    turnIndicator.textContent = yours ? `${turn} – du bist dran` : `${turn} am Zug`;
  }

  function updateCaptured() {
    // simple: show missing pieces (not perfect but ok)
    const start = { p:8, n:2, b:2, r:2, q:1 };
    const counts = { w: {p:0,n:0,b:0,r:0,q:0}, b: {p:0,n:0,b:0,r:0,q:0} };
    const board = game.board();
    board.forEach(row => row.forEach(p => {
      if (p && p.type !== "k") counts[p.color][p.type]++;
    }));
    const order = ["q","r","b","n","p"];
    let whiteCaptured = "", blackCaptured = "";
    order.forEach(t => {
      const missingW = start[t] - counts.w[t];
      const missingB = start[t] - counts.b[t];
      for (let i=0; i<missingB; i++) whiteCaptured += PIECES["b" + t.toUpperCase()];
      for (let i=0; i<missingW; i++) blackCaptured += PIECES["w" + t.toUpperCase()];
    });
    $("captured-white").textContent = whiteCaptured;
    $("captured-black").textContent = blackCaptured;
  }

  // ---------- Move Logic ----------
  function onSquareClick(sq) {
    if (game.game_over()) return;
    if (game.turn() !== myColor) return; // not your turn

    const piece = game.get(sq);

    if (selectedSquare) {
      // try move
      if (selectedSquare === sq) {
        selectedSquare = null;
        renderBoard();
        return;
      }

      const moves = game.moves({ square: selectedSquare, verbose: true });
      const move = moves.find(m => m.to === sq);

      if (move) {
        // promotion?
        if (move.flags.includes("p")) {
          pendingPromotion = { from: selectedSquare, to: sq };
          promotionModal.classList.remove("hidden");
          return;
        }
        doMove(selectedSquare, sq, "q");
      } else if (piece && piece.color === myColor) {
        selectedSquare = sq;
        renderBoard();
      } else {
        selectedSquare = null;
        renderBoard();
      }
    } else {
      if (piece && piece.color === myColor) {
        selectedSquare = sq;
        renderBoard();
      }
    }
  }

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
    // Accept only if it matches current turn (opponent's color)
    if (game.turn() === myColor) return; // shouldn't happen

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
      // hard resync if needed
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
    // Use public PeerJS cloud (free). For production you can host your own.
    peer = new Peer(id, {
      debug: 1,
      config: {
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:global.stun.twilio.com:3478" }
        ]
      }
    });

    peer.on("open", (id) => {
      console.log("Peer open:", id);
      setStatus("status-lobby", "Code bereit – warte auf Mitspieler…");
      updateConnectionUI("connecting");
    });

    peer.on("connection", (c) => {
      if (conn && conn.open) {
        c.close(); // only one opponent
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
        // code already taken → generate new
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
      // try to reconnect to the signaling server
      setTimeout(() => {
        if (peer && !peer.destroyed) peer.reconnect();
      }, 1500);
    });
  }

  function setupConnection(c) {
    conn = c;
    updateConnectionUI("connecting");

    conn.on("open", () => {
      console.log("Data channel open");
      updateConnectionUI("online");
      reconnectAttempts = 0;
      flushQueue();

      if (isHost) {
        // Host tells guest the color assignment and current fen
        send({
          type: "init",
          color: "b",          // guest is black
          fen: game.fen()
        });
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

    conn.on("error", (err) => {
      console.error("Conn error", err);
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
        // host just waits for new connection
        addChat("Warte auf erneute Verbindung…", "system");
      } else {
        // guest tries to reconnect to host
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

    // Guest gets a random peer ID, then connects to the host's code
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

  // also allow Enter on join input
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

  // ---------- URL param support ----------
  function checkUrlCode() {
    const params = new URLSearchParams(location.search);
    const code = params.get("code");
    if (code) {
      $("join-code").value = code.toUpperCase();
      // auto-join after short delay so UI is ready
      setTimeout(() => $("btn-join").click(), 400);
    }
  }

  // ---------- Init ----------
  checkUrlCode();

  // Prevent zoom on double-tap (iOS)
  let lastTouch = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouch <= 300) e.preventDefault();
    lastTouch = now;
  }, { passive: false });

})();
