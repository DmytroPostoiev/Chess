# Schach 2 Spieler – Session Code (P2P)

Einfaches HTML/CSS/JS Schach für zwei Spieler.  
Ein Spieler startet, bekommt einen **6-stelligen Code**, teilt ihn (oder den Link). Der zweite tritt bei.  

## Features

- **Peer-to-Peer** über WebRTC (PeerJS) – kein eigener Server nötig
- Session-Code + kopierbarer Link (`?code=XXXXXX`)
- Mobile-first (iPhone / iPad / Android) – große Felder, Touch-freundlich
- Chat mit Emojis
- Kurze Internet-Unterbrechungen: Zug-Queue + Reconnect-Versuch
- Schachregeln inkl. Rochade, En passant, Umwandlung, Matt/Patt
- Brett drehen, Aufgeben, Neues Spiel

## So starten

1. Dateien auf GitHub hochladen (oder lokal mit einem kleinen Server öffnen)
2. GitHub Pages aktivieren **oder** einfach `index.html` über einen lokalen Server öffnen  
   (PeerJS braucht HTTPS oder localhost)
3. Spieler 1: **Spiel starten** → Code / Link an Freund schicken
4. Spieler 2: Code eingeben oder Link öffnen

### Lokal testen

```bash
# Im Projektordner
npx serve .
# oder
python3 -m http.server 8080
```

Dann `http://localhost:8080` öffnen.

## Technik

| Teil          | Bibliothek / Technik      |
|---------------|---------------------------|
| Schachlogik   | chess.js (CDN)            |
| P2P           | PeerJS (öffentlicher Cloud-Server + STUN) |
| UI            | reines HTML + CSS + JS    |
| Hosting       | GitHub Pages geeignet     |

## Hinweise

- Der **Signaling-Server** von PeerJS braucht Internet. Die Züge selbst laufen danach direkt zwischen den Geräten (P2P).
- Bei längeren Verbindungsabbrüchen Seite neu laden und denselben Code erneut verwenden (Host muss noch online sein).
- Für produktiven Einsatz kann man einen eigenen PeerServer hosten (z. B. auf Render/Fly.io).

## Dateien

```
index.html   – Struktur
style.css    – Mobile-first Design
app.js       – Spiel + PeerJS + Chat
README.md    – diese Datei
```

Viel Spaß beim Spielen! ♟️
