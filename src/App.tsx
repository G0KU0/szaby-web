import { useEffect, useRef } from "react";

export function App() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    // ====== CONFIG ======
    const DISCORD_ID = "1095731086513930260";

    // ====== VIEW COUNTER ======
    function initViewCounter() {
      const counterEl = document.getElementById("view-count");
      if (!counterEl) return;

      const sessionKey = "profile_visited_session";
      const alreadyVisited = sessionStorage.getItem(sessionKey);
      let currentViews = parseInt(localStorage.getItem("profile_views_total") || "0", 10);

      if (!alreadyVisited) {
        currentViews += 1;
        localStorage.setItem("profile_views_total", currentViews.toString());
        sessionStorage.setItem(sessionKey, "1");
      }

      // Animate counter
      const target = currentViews;
      let current = 0;
      const steps = 40;
      const increment = Math.max(1, Math.floor(target / steps));
      const timer = setInterval(() => {
        current += increment;
        if (current >= target) {
          current = target;
          clearInterval(timer);
        }
        counterEl.textContent = current.toLocaleString("hu-HU");
      }, 25);
    }

    // ====== DISCORD (Lanyard WebSocket) ======
    function initDiscord() {
      let ws: WebSocket | null = null;
      let heartbeatInterval: ReturnType<typeof setInterval> | null = null;
      let elapsedInterval: ReturnType<typeof setInterval> | null = null;

      function getAvatarUrl(user: any): string {
        if (user.avatar) {
          const ext = user.avatar.startsWith("a_") ? "gif" : "png";
          return "https://cdn.discordapp.com/avatars/" + user.id + "/" + user.avatar + "." + ext + "?size=256";
        }
        const index = Number(BigInt(user.id) >> 22n) % 6;
        return "https://cdn.discordapp.com/embed/avatars/" + index + ".png";
      }

      function getActivityImage(activity: any): string | null {
        if (activity.assets && activity.assets.large_image) {
          const img = activity.assets.large_image;
          if (img.startsWith("mp:external/")) {
            return "https://media.discordapp.net/external/" + img.replace("mp:external/", "");
          }
          if (activity.application_id) {
            return "https://cdn.discordapp.com/app-assets/" + activity.application_id + "/" + img + ".png";
          }
        }
        return null;
      }

      function formatElapsed(startMs: number): string {
        const now = Date.now();
        const diff = Math.max(0, Math.floor((now - startMs) / 1000));
        const h = Math.floor(diff / 3600);
        const m = Math.floor((diff % 3600) / 60);
        const s = diff % 60;
        if (h > 0) return h + ":" + m.toString().padStart(2, "0") + ":" + s.toString().padStart(2, "0") + " óta";
        return m + ":" + s.toString().padStart(2, "0") + " óta";
      }

      const statusLabels: Record<string, string> = {
        online: "Elérhető",
        idle: "Tétlen",
        dnd: "Ne zavarj",
        offline: "Offline"
      };

      const statusColors: Record<string, string> = {
        online: "#10b981",
        idle: "#eab308",
        dnd: "#ef4444",
        offline: "#6b7280"
      };

      function updateUI(data: any) {
        const user = data.discord_user;
        const status = data.discord_status || "offline";
        const activities = data.activities || [];
        const spotify = data.spotify;

        // Profile avatar
        const profileAvatarEl = document.getElementById("profile-avatar") as HTMLImageElement;
        if (profileAvatarEl) {
          profileAvatarEl.src = getAvatarUrl(user);
          profileAvatarEl.onload = () => { profileAvatarEl.style.opacity = "1"; };
        }

        // Profile status dot
        const profileDot = document.getElementById("profile-status-dot");
        if (profileDot) {
          profileDot.style.backgroundColor = statusColors[status];
          if (status !== "offline") {
            profileDot.style.boxShadow = "0 0 8px " + statusColors[status];
          } else {
            profileDot.style.boxShadow = "none";
          }
        }

        // Display name
        const nameEl = document.getElementById("profile-name");
        if (nameEl) nameEl.textContent = user.display_name || user.global_name || user.username;

        const usernameEl = document.getElementById("profile-username");
        if (usernameEl) usernameEl.textContent = "@" + user.username;

        // Discord section
        const discordAvatar = document.getElementById("discord-avatar") as HTMLImageElement;
        if (discordAvatar) discordAvatar.src = getAvatarUrl(user);

        const discordName = document.getElementById("discord-name");
        if (discordName) discordName.textContent = user.display_name || user.global_name || user.username;

        const discordStatusDot = document.getElementById("discord-status-dot");
        if (discordStatusDot) discordStatusDot.style.backgroundColor = statusColors[status];

        const discordStatusLabel = document.getElementById("discord-status-label");
        if (discordStatusLabel) {
          discordStatusLabel.textContent = statusLabels[status];
          discordStatusLabel.style.color = statusColors[status];
        }

        const discordDotMain = document.getElementById("discord-dot-main");
        if (discordDotMain) {
          discordDotMain.style.backgroundColor = statusColors[status];
          if (status !== "offline") {
            discordDotMain.style.boxShadow = "0 0 8px " + statusColors[status];
          } else {
            discordDotMain.style.boxShadow = "none";
          }
        }

        // Copy username button
        const copyBtn = document.getElementById("discord-copy-btn");
        const copyUsername = document.getElementById("discord-copy-username");
        if (copyUsername) copyUsername.textContent = user.username;
        if (copyBtn) {
          copyBtn.onclick = () => {
            navigator.clipboard.writeText(user.username).catch(() => {
              const ta = document.createElement("textarea");
              ta.value = user.username;
              document.body.appendChild(ta);
              ta.select();
              document.execCommand("copy");
              document.body.removeChild(ta);
            });
            const copyText = document.getElementById("discord-copy-text");
            const copyIcon = document.getElementById("discord-copy-icon");
            if (copyText) { copyText.textContent = "Kimásolva!"; copyText.style.color = "#10b981"; }
            if (copyIcon) copyIcon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>';
            setTimeout(() => {
              if (copyText) { copyText.textContent = "Másolás"; copyText.style.color = "#6b7280"; }
              if (copyIcon) copyIcon.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>';
            }, 2000);
          };
        }

        // Custom status
        const customStatus = activities.find((a: any) => a.type === 4);
        const customStatusEl = document.getElementById("discord-custom-status");
        if (customStatusEl) {
          if (customStatus && customStatus.state) {
            customStatusEl.style.display = "block";
            customStatusEl.textContent = customStatus.state;
          } else {
            customStatusEl.style.display = "none";
          }
        }

        // Game activity
        const gameActivity = activities.find((a: any) => a.type === 0);
        const gameEl = document.getElementById("discord-game");
        if (gameEl) {
          if (gameActivity) {
            gameEl.style.display = "flex";
            const gameImg = document.getElementById("discord-game-img") as HTMLImageElement;
            const gameIcon = document.getElementById("discord-game-icon");
            const actImg = getActivityImage(gameActivity);
            if (actImg && gameImg && gameIcon) {
              gameImg.src = actImg;
              gameImg.style.display = "block";
              gameIcon.style.display = "none";
            } else if (gameImg && gameIcon) {
              gameImg.style.display = "none";
              gameIcon.style.display = "flex";
            }
            const gameName = document.getElementById("discord-game-name");
            if (gameName) gameName.textContent = gameActivity.name;
            const gameDetails = document.getElementById("discord-game-details");
            if (gameDetails) {
              gameDetails.textContent = gameActivity.details || "";
              gameDetails.style.display = gameActivity.details ? "block" : "none";
            }
            const gameState = document.getElementById("discord-game-state");
            if (gameState) {
              gameState.textContent = gameActivity.state || "";
              gameState.style.display = gameActivity.state ? "block" : "none";
            }

            // Elapsed timer for game
            if (elapsedInterval) clearInterval(elapsedInterval);
            const gameElapsed = document.getElementById("discord-game-elapsed");
            if (gameActivity.timestamps && gameActivity.timestamps.start && gameElapsed) {
              gameElapsed.style.display = "block";
              const update = () => { gameElapsed.textContent = formatElapsed(gameActivity.timestamps.start); };
              update();
              elapsedInterval = setInterval(update, 1000);
            } else if (gameElapsed) {
              gameElapsed.style.display = "none";
            }
          } else {
            gameEl.style.display = "none";
            if (elapsedInterval) clearInterval(elapsedInterval);
          }
        }

        // Spotify
        const spotifyEl = document.getElementById("discord-spotify");
        if (spotifyEl) {
          if (spotify) {
            spotifyEl.style.display = "flex";
            const spotifyImg = document.getElementById("discord-spotify-img") as HTMLImageElement;
            if (spotifyImg) spotifyImg.src = spotify.album_art_url;
            const spotifySong = document.getElementById("discord-spotify-song");
            if (spotifySong) spotifySong.textContent = spotify.song;
            const spotifyArtist = document.getElementById("discord-spotify-artist");
            if (spotifyArtist) spotifyArtist.textContent = spotify.artist;
          } else {
            spotifyEl.style.display = "none";
          }
        }

        // No activity message
        const noActivity = document.getElementById("discord-no-activity");
        if (noActivity) {
          if (!gameActivity && !spotify) {
            noActivity.style.display = "flex";
            noActivity.textContent = status === "offline" ? "Jelenleg offline" : "Jelenleg nem csinál semmit";
          } else {
            noActivity.style.display = "none";
          }
        }

        // Platform
        const platformEl = document.getElementById("discord-platform");
        if (platformEl) {
          if (status !== "offline") {
            let platforms = "";
            if (data.active_on_discord_desktop) platforms += '<span class="platform-badge">💻 Desktop</span>';
            if (data.active_on_discord_mobile) platforms += '<span class="platform-badge">📱 Mobil</span>';
            if (data.active_on_discord_web) platforms += '<span class="platform-badge">🌐 Web</span>';
            platformEl.innerHTML = platforms;
            platformEl.style.display = platforms ? "flex" : "none";
          } else {
            platformEl.style.display = "none";
          }
        }

        // Connection indicator
        const wifiEl = document.getElementById("discord-wifi");
        if (wifiEl) wifiEl.style.color = "#10b981";
      }

      function connect() {
        ws = new WebSocket("wss://api.lanyard.rest/socket");

        ws.onopen = () => {
          const wifiEl = document.getElementById("discord-wifi");
          if (wifiEl) wifiEl.style.color = "#10b981";
        };

        ws.onmessage = (event) => {
          const msg = JSON.parse(event.data);
          if (msg.op === 1) {
            ws!.send(JSON.stringify({ op: 2, d: { subscribe_to_id: DISCORD_ID } }));
            if (heartbeatInterval) clearInterval(heartbeatInterval);
            heartbeatInterval = setInterval(() => {
              if (ws && ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify({ op: 3 }));
              }
            }, msg.d.heartbeat_interval);
          }
          if (msg.op === 0) {
            updateUI(msg.d);
          }
        };

        ws.onerror = () => {
          const wifiEl = document.getElementById("discord-wifi");
          if (wifiEl) wifiEl.style.color = "#ef4444";
        };

        ws.onclose = () => {
          const wifiEl = document.getElementById("discord-wifi");
          if (wifiEl) wifiEl.style.color = "#ef4444";
          if (heartbeatInterval) clearInterval(heartbeatInterval);
          setTimeout(connect, 5000);
        };
      }

      connect();
    }

    // ====== MUSIC PLAYER ======
    function initMusicPlayer() {
      const playlist = [
        { title: "Blinding Lights", artist: "The Weeknd", cover: "https://picsum.photos/seed/blinding/120/120", duration: 203 },
        { title: "Believer", artist: "Imagine Dragons", cover: "https://picsum.photos/seed/believer/120/120", duration: 234 },
        { title: "The Search", artist: "NF", cover: "https://picsum.photos/seed/searchnf/120/120", duration: 265 },
        { title: "Faded", artist: "Alan Walker", cover: "https://picsum.photos/seed/faded/120/120", duration: 212 },
        { title: "Mockingbird", artist: "Eminem", cover: "https://picsum.photos/seed/mocking/120/120", duration: 251 },
      ];

      let currentTrack = 0;
      let isPlaying = false;
      let progress = 0;
      let volume = 75;
      let isMuted = false;
      let shuffleOn = false;
      let repeatOn = false;
      let showPlaylist = false;
      let progressInterval: ReturnType<typeof setInterval> | null = null;

      function formatTime(seconds: number) {
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return m + ":" + s.toString().padStart(2, "0");
      }

      function updatePlayerUI() {
        const track = playlist[currentTrack];
        const coverEl = document.getElementById("player-cover") as HTMLImageElement;
        if (coverEl) coverEl.src = track.cover;
        const titleEl = document.getElementById("player-title");
        if (titleEl) titleEl.textContent = track.title;
        const artistEl = document.getElementById("player-artist");
        if (artistEl) artistEl.textContent = track.artist;
        const durationEl = document.getElementById("player-duration");
        if (durationEl) durationEl.textContent = formatTime(track.duration);

        updateProgress();

        // Play/Pause icon
        const playIcon = document.getElementById("player-play-icon");
        if (playIcon) {
          playIcon.innerHTML = isPlaying
            ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="2"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>'
            : '<svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>';
        }

        // Equalizer
        const eqEl = document.getElementById("player-equalizer");
        if (eqEl) eqEl.style.display = isPlaying ? "flex" : "none";

        // Cover scale
        const coverWrapper = document.getElementById("player-cover-wrapper");
        if (coverWrapper) coverWrapper.style.transform = isPlaying ? "scale(1)" : "scale(0.95)";

        // Shuffle/Repeat
        const shuffleBtn = document.getElementById("player-shuffle");
        if (shuffleBtn) shuffleBtn.style.color = shuffleOn ? "#a855f7" : "#6b7280";
        const repeatBtn = document.getElementById("player-repeat");
        if (repeatBtn) repeatBtn.style.color = repeatOn ? "#a855f7" : "#6b7280";

        // Volume
        const volSlider = document.getElementById("player-volume") as HTMLInputElement;
        if (volSlider) volSlider.value = (isMuted ? 0 : volume).toString();
        const volLabel = document.getElementById("player-vol-label");
        if (volLabel) volLabel.textContent = (isMuted ? 0 : volume) + "%";
        const volIcon = document.getElementById("player-vol-icon");
        if (volIcon) {
          volIcon.innerHTML = (isMuted || volume === 0)
            ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>'
            : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>';
        }

        // Playlist
        const plContainer = document.getElementById("player-playlist");
        if (plContainer) {
          plContainer.style.display = showPlaylist ? "block" : "none";
          let html = "";
          playlist.forEach((t, i) => {
            const active = i === currentTrack;
            html += '<button class="playlist-item ' + (active ? "active" : "") + '" data-index="' + i + '">';
            html += '<span class="playlist-num">';
            if (active && isPlaying) {
              html += '<span class="mini-eq"><span class="eq-bar" style="animation-delay:0.1s"></span><span class="eq-bar" style="animation-delay:0.2s"></span><span class="eq-bar" style="animation-delay:0.3s"></span></span>';
            } else {
              html += (i + 1);
            }
            html += '</span>';
            html += '<img src="' + t.cover + '" alt="" class="playlist-cover" />';
            html += '<div class="playlist-info"><p class="playlist-title">' + t.title + '</p><p class="playlist-artist">' + t.artist + '</p></div>';
            html += '<span class="playlist-dur">' + formatTime(t.duration) + '</span>';
            html += '</button>';
          });
          plContainer.innerHTML = html;

          // Attach listeners
          plContainer.querySelectorAll(".playlist-item").forEach(btn => {
            btn.addEventListener("click", () => {
              const idx = parseInt((btn as HTMLElement).dataset.index || "0");
              currentTrack = idx;
              progress = 0;
              isPlaying = true;
              startProgress();
              updatePlayerUI();
            });
          });
        }

        // Playlist toggle text
        const plToggleText = document.getElementById("player-pl-text");
        if (plToggleText) plToggleText.textContent = showPlaylist ? "Lejátszási lista elrejtése" : "Lejátszási lista";
        const plToggleArrow = document.getElementById("player-pl-arrow");
        if (plToggleArrow) plToggleArrow.style.transform = showPlaylist ? "rotate(180deg)" : "rotate(0deg)";
      }

      function updateProgress() {
        const track = playlist[currentTrack];
        const pct = (progress / track.duration) * 100;
        const barFill = document.getElementById("player-bar-fill");
        if (barFill) barFill.style.width = pct + "%";
        const barThumb = document.getElementById("player-bar-thumb");
        if (barThumb) barThumb.style.left = "calc(" + pct + "% - 7px)";
        const currentTimeEl = document.getElementById("player-current");
        if (currentTimeEl) currentTimeEl.textContent = formatTime(progress);
      }

      function startProgress() {
        if (progressInterval) clearInterval(progressInterval);
        if (isPlaying) {
          progressInterval = setInterval(() => {
            progress += 0.5;
            if (progress >= playlist[currentTrack].duration) {
              if (repeatOn) {
                progress = 0;
              } else {
                nextTrack();
              }
            }
            updateProgress();
          }, 500);
        }
      }

      function nextTrack() {
        if (shuffleOn) {
          let next = Math.floor(Math.random() * playlist.length);
          while (next === currentTrack && playlist.length > 1) next = Math.floor(Math.random() * playlist.length);
          currentTrack = next;
        } else {
          currentTrack = (currentTrack + 1) % playlist.length;
        }
        progress = 0;
        updatePlayerUI();
      }

      function prevTrack() {
        if (progress > 3) {
          progress = 0;
        } else {
          currentTrack = (currentTrack - 1 + playlist.length) % playlist.length;
          progress = 0;
        }
        updatePlayerUI();
      }

      // Event listeners
      document.getElementById("player-play-btn")?.addEventListener("click", () => {
        isPlaying = !isPlaying;
        startProgress();
        updatePlayerUI();
      });

      document.getElementById("player-next-btn")?.addEventListener("click", () => {
        nextTrack();
        startProgress();
      });

      document.getElementById("player-prev-btn")?.addEventListener("click", () => {
        prevTrack();
        startProgress();
      });

      document.getElementById("player-shuffle")?.addEventListener("click", () => {
        shuffleOn = !shuffleOn;
        updatePlayerUI();
      });

      document.getElementById("player-repeat")?.addEventListener("click", () => {
        repeatOn = !repeatOn;
        updatePlayerUI();
      });

      document.getElementById("player-bar")?.addEventListener("click", (e: MouseEvent) => {
        const bar = document.getElementById("player-bar");
        if (!bar) return;
        const rect = bar.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const pct = Math.max(0, Math.min(1, x / rect.width));
        progress = pct * playlist[currentTrack].duration;
        updateProgress();
      });

      document.getElementById("player-vol-icon")?.addEventListener("click", () => {
        isMuted = !isMuted;
        updatePlayerUI();
      });

      document.getElementById("player-volume")?.addEventListener("input", (e) => {
        volume = parseInt((e.target as HTMLInputElement).value);
        if (isMuted) isMuted = false;
        updatePlayerUI();
      });

      document.getElementById("player-pl-toggle")?.addEventListener("click", () => {
        showPlaylist = !showPlaylist;
        updatePlayerUI();
      });

      updatePlayerUI();
    }

    // ====== MOUSE GLOW ======
    function initMouseGlow() {
      const glow = document.getElementById("mouse-glow");
      if (!glow) return;
      document.addEventListener("mousemove", (e) => {
        glow.style.left = (e.clientX - 300) + "px";
        glow.style.top = (e.clientY - 300) + "px";
      });
    }

    // ====== PARTICLES ======
    function initParticles() {
      const container = document.getElementById("particles");
      if (!container) return;
      for (let i = 0; i < 25; i++) {
        const p = document.createElement("div");
        p.className = "particle";
        p.style.width = (Math.random() * 3 + 1) + "px";
        p.style.height = p.style.width;
        p.style.left = (Math.random() * 100) + "%";
        p.style.top = (Math.random() * 100) + "%";
        p.style.animationDelay = (Math.random() * 10) + "s";
        p.style.animationDuration = (Math.random() * 20 + 15) + "s";
        container.appendChild(p);
      }
    }

    // Init everything
    initMouseGlow();
    initParticles();
    initViewCounter();
    initDiscord();
    initMusicPlayer();

  }, []);

  return (
    <div ref={containerRef}>
      <div dangerouslySetInnerHTML={{ __html: `
<!-- ====== STYLES ====== -->
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; overflow-x: hidden; background: #000; }
  ::selection { background: rgba(139,92,246,0.3); color: white; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 10px; }

  /* Background */
  .bg-video-container { position: fixed; inset: 0; z-index: 0; }
  .bg-video-container video { width: 100%; height: 100%; object-fit: cover; }
  .bg-overlay { position: absolute; inset: 0; background: rgba(0,0,0,0.75); }
  .bg-gradient1 { position: absolute; inset: 0; background: linear-gradient(to bottom, rgba(0,0,0,0.4), transparent, rgba(0,0,0,0.8)); }
  .bg-gradient2 { position: absolute; inset: 0; background: linear-gradient(to right, rgba(88,28,135,0.1), transparent, rgba(30,58,138,0.1)); }

  /* Mouse glow */
  #mouse-glow {
    position: fixed; z-index: 1; width: 600px; height: 600px; border-radius: 50%;
    opacity: 0.12; filter: blur(120px); pointer-events: none;
    background: radial-gradient(circle, rgba(139,92,246,0.6) 0%, rgba(59,130,246,0.3) 40%, transparent 70%);
    transition: left 1s ease-out, top 1s ease-out;
  }

  /* Particles */
  #particles { position: fixed; inset: 0; z-index: 1; overflow: hidden; pointer-events: none; }
  .particle {
    position: absolute; border-radius: 50%; background: rgba(255,255,255,0.08);
    animation: float linear infinite;
  }
  @keyframes float {
    0%, 100% { transform: translateY(0) translateX(0); opacity: 0.2; }
    25% { transform: translateY(-120px) translateX(25px); opacity: 0.5; }
    50% { transform: translateY(-250px) translateX(-15px); opacity: 0.2; }
    75% { transform: translateY(-380px) translateX(20px); opacity: 0.4; }
  }

  /* Main content */
  .main-content {
    position: relative; z-index: 10; display: flex; flex-direction: column;
    align-items: center; min-height: 100vh; padding: 2rem 1rem;
  }
  @media (min-width: 640px) { .main-content { padding: 3rem 1rem; justify-content: center; } }
  .content-wrapper { width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 1.25rem; }

  /* Card base */
  .card {
    position: relative; overflow: hidden; border-radius: 1rem; border: 1px solid rgba(255,255,255,0.1);
    background: rgba(255,255,255,0.05); padding: 1.25rem; backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    transition: all 0.5s ease;
  }
  .card:hover { border-color: rgba(139,92,246,0.3); background: rgba(255,255,255,0.08); box-shadow: 0 25px 50px rgba(139,92,246,0.1); }

  /* Animations */
  @keyframes fadeInUp { from { opacity: 0; transform: translateY(30px); } to { opacity: 1; transform: translateY(0); } }
  .animate-in { animation: fadeInUp 0.7s ease-out forwards; }
  .delay-1 { animation-delay: 0s; }
  .delay-2 { animation-delay: 0.15s; opacity: 0; }
  .delay-3 { animation-delay: 0.3s; opacity: 0; }
  .delay-4 { animation-delay: 0.45s; opacity: 0; }

  @keyframes musicBar {
    0%, 100% { height: 3px; }
    25% { height: 14px; }
    50% { height: 6px; }
    75% { height: 16px; }
  }
  .eq-bar {
    display: inline-block; width: 3px; border-radius: 9999px; background: #22c55e;
    animation: musicBar 0.8s ease-in-out infinite;
  }
  .eq-bar-white { background: white; width: 2.5px; }
  .eq-bar-purple { background: #a855f7; width: 2px; }

  /* ====== PROFILE CARD ====== */
  .profile-card { text-align: center; padding: 1.5rem; }
  .profile-banner { position: absolute; top: 0; left: 0; right: 0; height: 6rem; overflow: hidden; border-radius: 1rem 1rem 0 0; }
  .profile-banner-inner { height: 100%; width: 100%; background: linear-gradient(135deg, rgba(147,51,234,0.3), rgba(37,99,235,0.2), rgba(6,182,212,0.3)); }
  .profile-banner::after { content: ''; position: absolute; inset: 0; backdrop-filter: blur(30px); }

  .avatar-wrapper {
    position: relative; z-index: 10; display: inline-block; margin-bottom: 1rem; margin-top: 1rem;
  }
  .avatar-ring {
    width: 7rem; height: 7rem; border-radius: 50%; padding: 3px;
    background: linear-gradient(135deg, #a855f7, #3b82f6, #06b6d4);
    box-shadow: 0 8px 32px rgba(139,92,246,0.25);
    transition: transform 0.5s;
  }
  .card:hover .avatar-ring { transform: scale(1.05); }
  .avatar-inner { width: 100%; height: 100%; border-radius: 50%; background: #111827; padding: 2px; }
  .avatar-inner img { width: 100%; height: 100%; border-radius: 50%; object-fit: cover; opacity: 0; transition: opacity 0.7s, transform 0.7s; }
  .avatar-inner img.loaded { opacity: 1; }

  #profile-status-dot {
    position: absolute; bottom: 4px; right: 4px; width: 20px; height: 20px;
    border-radius: 50%; border: 3px solid #111827; background: #6b7280;
    transition: all 0.3s;
  }

  .profile-name {
    margin-bottom: 0.25rem; font-size: 1.5rem; font-weight: 700;
    background: linear-gradient(to right, white, #e9d5ff, white);
    -webkit-background-clip: text; -webkit-text-fill-color: transparent;
    background-clip: text;
  }
  .profile-username { color: #9ca3af; font-size: 0.875rem; margin-bottom: 1rem; }

  .badges { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.5rem; margin-bottom: 1rem; }
  .badge {
    display: inline-flex; align-items: center; gap: 0.375rem; padding: 0.25rem 0.75rem;
    border-radius: 9999px; background: rgba(255,255,255,0.05); font-size: 0.75rem;
    color: #d1d5db; border: 1px solid rgba(255,255,255,0.1);
  }

  .bio { max-width: 24rem; margin: 0 auto; font-size: 0.875rem; line-height: 1.6; color: #9ca3af; }

  /* ====== DISCORD CARD ====== */
  .discord-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; }
  .discord-user { display: flex; align-items: center; gap: 0.75rem; }
  .discord-avatar-wrapper { position: relative; }
  .discord-avatar-ring {
    width: 3rem; height: 3rem; border-radius: 0.75rem; overflow: hidden;
    background: rgba(88,101,242,0.2); border: 1px solid rgba(88,101,242,0.3);
  }
  .discord-avatar-ring img { width: 100%; height: 100%; object-fit: cover; border-radius: 0.75rem; }
  #discord-dot-main {
    position: absolute; bottom: -2px; right: -2px; width: 1rem; height: 1rem;
    border-radius: 50%; border: 2.5px solid rgba(17,24,39,0.8); background: #6b7280;
    transition: all 0.3s;
  }
  .discord-name { font-size: 0.875rem; font-weight: 600; color: white; }
  .discord-status-row { display: flex; align-items: center; gap: 0.375rem; font-size: 0.75rem; }
  #discord-status-dot { width: 0.5rem; height: 0.5rem; border-radius: 50%; }
  #discord-wifi { transition: color 0.3s; color: #ef4444; }

  .discord-copy-btn {
    display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;
    width: 100%; padding: 0.5rem 0.75rem; margin-bottom: 1rem; border-radius: 0.5rem;
    background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
    color: #d1d5db; font-size: 0.75rem; cursor: pointer;
    transition: all 0.3s;
  }
  .discord-copy-btn:hover { background: rgba(255,255,255,0.1); color: white; border-color: rgba(255,255,255,0.2); }
  .discord-copy-btn:active { transform: scale(0.98); }
  .discord-copy-left { display: flex; align-items: center; gap: 0.5rem; }
  .discord-copy-right { display: flex; align-items: center; gap: 0.375rem; }
  #discord-copy-username { font-family: monospace; }
  #discord-copy-text { color: #6b7280; transition: color 0.3s; }

  #discord-custom-status {
    display: none; margin-bottom: 0.75rem; padding: 0.5rem 0.75rem;
    border-radius: 0.5rem; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05);
    font-size: 0.75rem; color: #9ca3af;
  }

  .discord-activities { display: flex; flex-direction: column; gap: 0.5rem; }

  .activity-card {
    display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem;
    border-radius: 0.75rem; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05);
    transition: background 0.3s;
  }
  .activity-card:hover { background: rgba(255,255,255,0.06); }
  .activity-img { width: 2.5rem; height: 2.5rem; border-radius: 0.5rem; object-fit: cover; }
  .activity-icon {
    width: 2.5rem; height: 2.5rem; border-radius: 0.5rem; display: flex;
    align-items: center; justify-content: center; background: rgba(34,197,94,0.1);
  }
  .activity-info { flex: 1; min-width: 0; }
  .activity-label { font-size: 10px; font-weight: 500; text-transform: uppercase; letter-spacing: 0.1em; color: rgba(74,222,128,0.7); }
  .activity-name { font-size: 0.875rem; font-weight: 500; color: white; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .activity-details { font-size: 11px; color: #9ca3af; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .activity-state { font-size: 11px; color: #6b7280; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .activity-right { display: flex; flex-direction: column; align-items: flex-end; gap: 0.25rem; }
  .activity-pulse { width: 0.5rem; height: 0.5rem; border-radius: 50%; background: #22c55e; animation: pulse 2s infinite; }
  @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
  .activity-elapsed { font-size: 9px; color: #6b7280; }

  .spotify-label { color: rgba(74,222,128,0.7); display: flex; align-items: center; gap: 0.25rem; }
  .spotify-eq { display: flex; align-items: flex-end; gap: 2px; }

  #discord-no-activity {
    display: flex; align-items: center; justify-content: center; padding: 1rem;
    border-radius: 0.75rem; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.05);
    font-size: 0.75rem; color: #6b7280;
  }

  #discord-platform { display: none; justify-content: flex-end; gap: 0.5rem; margin-top: 0.75rem; }
  .platform-badge {
    padding: 0.125rem 0.5rem; border-radius: 0.25rem; background: rgba(255,255,255,0.05);
    font-size: 9px; color: #6b7280; border: 1px solid rgba(255,255,255,0.05);
  }

  /* ====== MUSIC PLAYER ====== */
  .player-header { display: flex; align-items: center; gap: 0.5rem; color: #9ca3af; margin-bottom: 1rem; }
  .player-header span { font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.15em; }

  .player-track { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.25rem; }
  #player-cover-wrapper {
    width: 4rem; height: 4rem; flex-shrink: 0; border-radius: 0.75rem; overflow: hidden;
    box-shadow: 0 8px 32px rgba(0,0,0,0.4); position: relative; transition: transform 0.5s;
  }
  #player-cover-wrapper img { width: 100%; height: 100%; object-fit: cover; }
  #player-equalizer {
    display: none; position: absolute; inset: 0; background: rgba(0,0,0,0.3);
    align-items: center; justify-content: center; gap: 3px;
  }
  .player-track-info { flex: 1; min-width: 0; }
  #player-title { font-size: 1rem; font-weight: 700; color: white; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #player-artist { font-size: 0.875rem; color: #9ca3af; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Progress bar */
  .player-progress { margin-bottom: 0.75rem; }
  #player-bar {
    position: relative; height: 6px; border-radius: 9999px; background: rgba(255,255,255,0.1);
    cursor: pointer; transition: height 0.2s;
  }
  #player-bar:hover { height: 10px; }
  #player-bar-fill {
    position: absolute; inset: 0; right: auto; border-radius: 9999px;
    background: linear-gradient(to right, #a855f7, #ec4899); transition: width 0.2s;
  }
  #player-bar-thumb {
    position: absolute; top: 50%; width: 14px; height: 14px; border-radius: 50%;
    background: white; transform: translateY(-50%); box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    opacity: 0; transition: opacity 0.2s;
  }
  #player-bar:hover #player-bar-thumb { opacity: 1; }
  .player-times { display: flex; justify-content: space-between; margin-top: 0.375rem; font-size: 10px; color: #6b7280; }

  /* Controls */
  .player-controls { display: flex; align-items: center; justify-content: space-between; }
  .player-ctrl-btn {
    padding: 0.5rem; border-radius: 0.5rem; background: none; border: none;
    color: #d1d5db; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; justify-content: center;
  }
  .player-ctrl-btn:hover { background: rgba(255,255,255,0.1); color: white; }
  .player-ctrl-btn:active { transform: scale(0.9); }
  .player-ctrl-side { padding: 0.5rem; border-radius: 0.5rem; background: none; border: none; cursor: pointer; transition: all 0.2s; }
  .player-ctrl-side:hover { background: rgba(255,255,255,0.1); }
  .player-ctrl-side:active { transform: scale(0.9); }

  .player-play-btn {
    width: 3rem; height: 3rem; border-radius: 50%; border: none;
    background: linear-gradient(135deg, #a855f7, #ec4899); color: white;
    display: flex; align-items: center; justify-content: center; cursor: pointer;
    box-shadow: 0 8px 32px rgba(168,85,247,0.3);
    transition: all 0.2s;
  }
  .player-play-btn:hover { transform: scale(1.1); box-shadow: 0 8px 32px rgba(168,85,247,0.5); }
  .player-play-btn:active { transform: scale(0.95); }
  .player-main-btns { display: flex; align-items: center; gap: 0.375rem; }

  /* Volume */
  .player-volume-row { display: flex; align-items: center; gap: 0.625rem; margin-top: 1rem; }
  .player-vol-btn { background: none; border: none; color: #9ca3af; cursor: pointer; transition: color 0.2s; display: flex; }
  .player-vol-btn:hover { color: white; }
  #player-volume {
    flex: 1; -webkit-appearance: none; appearance: none; background: transparent; cursor: pointer;
  }
  #player-volume::-webkit-slider-runnable-track { height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.1); }
  #player-volume::-webkit-slider-thumb {
    -webkit-appearance: none; width: 14px; height: 14px; border-radius: 50%;
    background: white; margin-top: -5px; box-shadow: 0 2px 6px rgba(0,0,0,0.3);
  }
  #player-volume::-moz-range-track { height: 4px; border-radius: 9999px; background: rgba(255,255,255,0.1); }
  #player-volume::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: white; border: none; }
  #player-vol-label { width: 2rem; text-align: right; font-size: 10px; color: #6b7280; font-variant-numeric: tabular-nums; }

  /* Playlist toggle */
  .player-pl-toggle {
    display: flex; align-items: center; justify-content: center; gap: 0.375rem;
    width: 100%; margin-top: 0.75rem; padding: 0.5rem; border-radius: 0.5rem;
    background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05);
    color: #6b7280; font-size: 10px; text-transform: uppercase; letter-spacing: 0.15em;
    cursor: pointer; transition: all 0.3s;
  }
  .player-pl-toggle:hover { background: rgba(255,255,255,0.06); color: #9ca3af; }
  #player-pl-arrow { transition: transform 0.3s; }

  /* Playlist items */
  #player-playlist { display: none; margin-top: 0.5rem; }
  .playlist-item {
    display: flex; align-items: center; gap: 0.75rem; width: 100%; padding: 0.5rem 0.625rem;
    border-radius: 0.5rem; background: none; border: none; color: #9ca3af;
    cursor: pointer; text-align: left; transition: all 0.2s;
  }
  .playlist-item:hover { background: rgba(255,255,255,0.05); color: #d1d5db; }
  .playlist-item.active { background: rgba(255,255,255,0.1); color: white; border: 1px solid rgba(255,255,255,0.1); }
  .playlist-num { width: 1.25rem; text-align: center; font-size: 10px; color: #4b5563; }
  .playlist-cover { width: 2rem; height: 2rem; border-radius: 0.25rem; object-fit: cover; }
  .playlist-info { flex: 1; min-width: 0; }
  .playlist-title { font-size: 0.75rem; font-weight: 500; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .playlist-artist { font-size: 10px; color: #6b7280; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .playlist-dur { font-size: 10px; color: #6b7280; font-variant-numeric: tabular-nums; }
  .mini-eq { display: flex; align-items: flex-end; justify-content: center; gap: 1.5px; height: 12px; }

  /* ====== SOCIAL LINKS ====== */
  .social-title { text-align: center; font-size: 10px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.2em; color: #6b7280; margin-bottom: 1rem; }
  .social-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 0.5rem; }
  .social-link {
    display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem;
    border-radius: 0.75rem; background: rgba(255,255,255,0.03); border: 1px solid rgba(255,255,255,0.05);
    text-decoration: none; color: white; transition: all 0.3s;
  }
  .social-link:hover { background: rgba(255,255,255,0.08); border-color: rgba(255,255,255,0.15); transform: translateY(-2px); }
  .social-link:active { transform: scale(0.97); }
  .social-icon {
    width: 2.25rem; height: 2.25rem; border-radius: 0.5rem; display: flex;
    align-items: center; justify-content: center; color: white;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3); transition: transform 0.3s;
  }
  .social-link:hover .social-icon { transform: scale(1.1) rotate(3deg); }
  .social-info { min-width: 0; flex: 1; }
  .social-name { font-size: 0.75rem; font-weight: 600; display: flex; align-items: center; gap: 0.25rem; }
  .social-name svg { opacity: 0; transition: opacity 0.3s; width: 10px; height: 10px; color: #6b7280; }
  .social-link:hover .social-name svg { opacity: 1; }
  .social-sub { font-size: 10px; color: #6b7280; }

  /* ====== VIEW COUNTER ====== */
  .view-counter {
    position: fixed; bottom: 1rem; right: 1rem; z-index: 50;
    display: flex; align-items: center; gap: 0.5rem; padding: 0.375rem 0.75rem;
    border-radius: 9999px; background: rgba(0,0,0,0.4); backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px); border: 1px solid rgba(255,255,255,0.1);
    cursor: default; user-select: none; transition: background 0.3s;
  }
  .view-counter:hover { background: rgba(0,0,0,0.6); }
  .view-counter svg { color: #6b7280; }
  #view-count { font-size: 11px; font-weight: 500; color: #9ca3af; font-variant-numeric: tabular-nums; }

  /* Tooltip */
  .view-counter .tooltip {
    display: none; position: absolute; bottom: 100%; right: 0; margin-bottom: 0.5rem;
    white-space: nowrap; padding: 0.375rem 0.75rem; border-radius: 0.5rem;
    background: rgba(17,24,39,0.95); font-size: 0.75rem; color: #d1d5db;
    box-shadow: 0 20px 40px rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1);
    backdrop-filter: blur(8px);
  }
  .view-counter:hover .tooltip { display: block; }
  .tooltip::after { content: ''; position: absolute; bottom: -4px; right: 1rem; width: 8px; height: 8px; transform: rotate(45deg); background: rgba(17,24,39,0.95); }
</style>

<!-- ====== BACKGROUND ====== -->
<div class="bg-video-container">
  <video autoplay muted loop playsinline poster="https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=1920&q=80">
    <source src="https://cdn.pixabay.com/video/2020/02/10/32112-390585264_large.mp4" type="video/mp4" />
    <source src="https://cdn.pixabay.com/video/2024/02/14/200573-913000928_large.mp4" type="video/mp4" />
  </video>
  <div class="bg-overlay"></div>
  <div class="bg-gradient1"></div>
  <div class="bg-gradient2"></div>
</div>

<!-- Mouse glow -->
<div id="mouse-glow"></div>

<!-- Particles -->
<div id="particles"></div>

<!-- ====== MAIN CONTENT ====== -->
<div class="main-content">
  <div class="content-wrapper">

    <!-- PROFILE CARD -->
    <div class="card profile-card animate-in delay-1">
      <div class="profile-banner"><div class="profile-banner-inner"></div></div>
      <div class="avatar-wrapper">
        <div class="avatar-ring">
          <div class="avatar-inner">
            <img id="profile-avatar" src="https://cdn.discordapp.com/embed/avatars/0.png" alt="Avatar" />
          </div>
        </div>
        <div id="profile-status-dot"></div>
      </div>
      <h1 class="profile-name" id="profile-name">Loading...</h1>
      <p class="profile-username" id="profile-username">@...</p>
      <div class="badges">
        <span class="badge">📍 Hungary 🇭🇺</span>
        <span class="badge">🎮 Gamer</span>
        <span class="badge">🎵 Music Lover</span>
        <span class="badge">💻 Developer</span>
      </div>
      <p class="bio">
        🎮 Gamer & Content Creator | 🎵 Zenefüggő | 💻 Fejlesztő<br/>
        Imádok játszani, zenét hallgatni és új dolgokat alkotni. Ha tetszik amit csinálok, kövess be a social médiákon! 🚀
      </p>
    </div>

    <!-- DISCORD CARD -->
    <div class="card animate-in delay-2">
      <div class="discord-header">
        <div class="discord-user">
          <div class="discord-avatar-wrapper">
            <div class="discord-avatar-ring">
              <img id="discord-avatar" src="https://cdn.discordapp.com/embed/avatars/0.png" alt="" />
            </div>
            <div id="discord-dot-main"></div>
          </div>
          <div>
            <div class="discord-name" id="discord-name">Loading...</div>
            <div class="discord-status-row">
              <div id="discord-status-dot" style="background:#6b7280;"></div>
              <span id="discord-status-label" style="color:#6b7280;">Offline</span>
            </div>
          </div>
        </div>
        <div id="discord-wifi">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"></path><path d="M1.42 9a16 16 0 0 1 21.16 0"></path><path d="M8.53 16.11a6 6 0 0 1 6.95 0"></path><line x1="12" y1="20" x2="12.01" y2="20"></line></svg>
        </div>
      </div>

      <!-- Copy Username -->
      <button class="discord-copy-btn" id="discord-copy-btn" title="Kattints a másoláshoz">
        <div class="discord-copy-left">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="#5865F2"><path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>
          <span id="discord-copy-username">...</span>
        </div>
        <div class="discord-copy-right">
          <span id="discord-copy-text" style="color:#6b7280;">Másolás</span>
          <span id="discord-copy-icon"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg></span>
        </div>
      </button>

      <!-- Custom Status -->
      <div id="discord-custom-status"></div>

      <!-- Activities -->
      <div class="discord-activities">
        <!-- Game -->
        <div class="activity-card" id="discord-game" style="display:none;">
          <img id="discord-game-img" class="activity-img" src="" alt="" style="display:none;" />
          <div id="discord-game-icon" class="activity-icon" style="display:flex;">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="6" y1="12" x2="10" y2="12"></line><line x1="8" y1="10" x2="8" y2="14"></line><circle cx="15" cy="13" r="1"></circle><circle cx="18" cy="11" r="1"></circle><rect x="2" y="6" width="20" height="12" rx="2"></rect></svg>
          </div>
          <div class="activity-info">
            <p class="activity-label">Játszik</p>
            <p class="activity-name" id="discord-game-name"></p>
            <p class="activity-details" id="discord-game-details" style="display:none;"></p>
            <p class="activity-state" id="discord-game-state" style="display:none;"></p>
          </div>
          <div class="activity-right">
            <div class="activity-pulse"></div>
            <span class="activity-elapsed" id="discord-game-elapsed" style="display:none;"></span>
          </div>
        </div>

        <!-- Spotify -->
        <div class="activity-card" id="discord-spotify" style="display:none;">
          <img id="discord-spotify-img" class="activity-img" src="" alt="" style="box-shadow: 0 4px 12px rgba(0,0,0,0.3);" />
          <div class="activity-info">
            <p class="activity-label spotify-label">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
              Zenét hallgat
            </p>
            <p class="activity-name" id="discord-spotify-song"></p>
            <p class="activity-details" id="discord-spotify-artist" style="display:block;"></p>
          </div>
          <div class="spotify-eq">
            <span class="eq-bar" style="animation-delay:0.1s;height:14px;"></span>
            <span class="eq-bar" style="animation-delay:0.25s;height:14px;"></span>
            <span class="eq-bar" style="animation-delay:0.4s;height:14px;"></span>
            <span class="eq-bar" style="animation-delay:0.55s;height:14px;"></span>
          </div>
        </div>

        <!-- No activity -->
        <div id="discord-no-activity">Jelenleg offline</div>
      </div>

      <!-- Platform -->
      <div id="discord-platform"></div>
    </div>

    <!-- MUSIC PLAYER CARD -->
    <div class="card animate-in delay-3">
      <div class="player-header">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"></path><circle cx="6" cy="18" r="3"></circle><circle cx="18" cy="16" r="3"></circle></svg>
        <span>Zenelejátszó</span>
      </div>
      <div class="player-track">
        <div id="player-cover-wrapper">
          <img id="player-cover" src="https://picsum.photos/seed/blinding/120/120" alt="" />
          <div id="player-equalizer">
            <span class="eq-bar eq-bar-white" style="animation-delay:0.1s;height:10px;"></span>
            <span class="eq-bar eq-bar-white" style="animation-delay:0.22s;height:10px;"></span>
            <span class="eq-bar eq-bar-white" style="animation-delay:0.34s;height:10px;"></span>
            <span class="eq-bar eq-bar-white" style="animation-delay:0.46s;height:10px;"></span>
          </div>
        </div>
        <div class="player-track-info">
          <div id="player-title">Blinding Lights</div>
          <div id="player-artist">The Weeknd</div>
        </div>
      </div>

      <!-- Progress -->
      <div class="player-progress">
        <div id="player-bar">
          <div id="player-bar-fill" style="width:0%;"></div>
          <div id="player-bar-thumb" style="left:0;"></div>
        </div>
        <div class="player-times">
          <span id="player-current">0:00</span>
          <span id="player-duration">3:23</span>
        </div>
      </div>

      <!-- Controls -->
      <div class="player-controls">
        <button class="player-ctrl-side" id="player-shuffle" style="color:#6b7280;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>
        </button>
        <div class="player-main-btns">
          <button class="player-ctrl-btn" id="player-prev-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1"><polygon points="19 20 9 12 19 4 19 20"></polygon><line x1="5" y1="19" x2="5" y2="5"></line></svg>
          </button>
          <button class="player-play-btn" id="player-play-btn">
            <span id="player-play-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="white" stroke="white" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>
            </span>
          </button>
          <button class="player-ctrl-btn" id="player-next-btn">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1"><polygon points="5 4 15 12 5 20 5 4"></polygon><line x1="19" y1="5" x2="19" y2="19"></line></svg>
          </button>
        </div>
        <button class="player-ctrl-side" id="player-repeat" style="color:#6b7280;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="17 1 21 5 17 9"></polyline><path d="M3 11V9a4 4 0 0 1 4-4h14"></path><polyline points="7 23 3 19 7 15"></polyline><path d="M21 13v2a4 4 0 0 1-4 4H3"></path></svg>
        </button>
      </div>

      <!-- Volume -->
      <div class="player-volume-row">
        <button class="player-vol-btn" id="player-vol-icon">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
        </button>
        <input type="range" id="player-volume" min="0" max="100" value="75" />
        <span id="player-vol-label">75%</span>
      </div>

      <!-- Playlist toggle -->
      <button class="player-pl-toggle" id="player-pl-toggle">
        <span id="player-pl-text">Lejátszási lista</span>
        <svg id="player-pl-arrow" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div id="player-playlist"></div>
    </div>

    <!-- SOCIAL LINKS CARD -->
    <div class="card animate-in delay-4">
      <div class="social-title">Social Media</div>
      <div class="social-grid">
        <!-- TikTok -->
        <a href="https://tiktok.com/@" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#ff0050,#00f2ea);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.6a8.2 8.2 0 0 0 4.76 1.52V6.69h-1z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">TikTok <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Követés</div>
          </div>
        </a>
        <!-- YouTube -->
        <a href="https://youtube.com/@" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#FF0000,#cc0000);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">YouTube <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Feliratkozás</div>
          </div>
        </a>
        <!-- Spotify -->
        <a href="https://open.spotify.com/" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#1DB954,#169c46);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">Spotify <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Hallgatás</div>
          </div>
        </a>
        <!-- Twitch -->
        <a href="https://twitch.tv/" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#9146FF,#772ce8);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">Twitch <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Követés</div>
          </div>
        </a>
        <!-- Instagram -->
        <a href="https://instagram.com/" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#f09433,#e6683c,#dc2743);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">Instagram <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Követés</div>
          </div>
        </a>
        <!-- Twitter/X -->
        <a href="https://x.com/" target="_blank" rel="noopener noreferrer" class="social-link">
          <div class="social-icon" style="background:linear-gradient(135deg,#333,#000);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
          </div>
          <div class="social-info">
            <div class="social-name">Twitter / X <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg></div>
            <div class="social-sub">Követés</div>
          </div>
        </a>
      </div>
    </div>

  </div>
  <div style="height:4rem;"></div>
</div>

<!-- VIEW COUNTER -->
<div class="view-counter">
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>
  <span id="view-count">0</span>
  <div class="tooltip">Összes megtekintés</div>
</div>
      ` }} />
    </div>
  );
}
