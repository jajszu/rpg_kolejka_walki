
(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);

  const playersElement = $("#players");
  const modal = $("#addModal");
  const form = $("#addForm");

  const STORAGE_KEY = "combat-queue-v1";

  let state = {
    round: 1,
    activeId: null,
    players: []
  };

  function createId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function sortedPlayers() {
    return [...state.players].sort(
      (a, b) => b.initiative - a.initiative || a.order - b.order
    );
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Nie udało się zapisać kolejki:", error);
    }
  }

  function loadState() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY)
      );

      if (saved && Array.isArray(saved.players)) {
        state = {
          round: Number(saved.round) > 0
            ? Number(saved.round)
            : 1,

          activeId: saved.activeId || null,

          players: saved.players.map((player, index) => ({
            id: player.id || createId(),
            name: String(player.name || "Bez nazwy"),
            initiative: Number(player.initiative) || 0,
            hp: Math.max(0, Number(player.hp) || 0),
            adv: Math.max(0, Number(player.adv) || 0),
            order: Number(player.order) || index
          }))
        };
      }
    } catch (error) {
      console.warn("Nie udało się odczytać kolejki:", error);
    }
  }

  function render() {
    const players = sortedPlayers();

    $("#round").textContent = state.round;

    $("#count").textContent =
      `${players.length} ${players.length === 1 ? "uczestnik" : "uczestników"}`;

    $("#nextBtn").disabled = players.length === 0;

    if (players.length === 0) {
      playersElement.innerHTML = `
        <div class="empty">
          <strong>Brak uczestników</strong>
          Dodaj pierwszą postać, aby rozpocząć walkę.
        </div>
      `;

      return;
    }

    playersElement.innerHTML = players.map((player) => `
      <article
        class="player ${player.id === state.activeId ? "active" : ""}"
        data-id="${escapeHtml(player.id)}"
      >
        <div class="initiative">
          <input
            aria-label="Inicjatywa ${escapeHtml(player.name)}"
            class="initiative-input"
            type="number"
            value="${player.initiative}"
            data-field="initiative"
          >
        </div>

        <div class="player-main">
          <input
            class="name"
            aria-label="Nazwa postaci"
            maxlength="32"
            value="${escapeHtml(player.name)}"
            data-field="name"
          >

          <div class="stats">
            <div class="stat">
              <span class="heart">♥</span>
              <b>${player.hp}</b>

              <span class="adjust">
                <button class="mini" type="button"
                  data-action="hp-" aria-label="Odejmij HP">−</button>

                <button class="mini" type="button"
                  data-action="hp+" aria-label="Dodaj HP">+</button>
              </span>
            </div>

            <div class="stat">
              <span class="adv">◆</span>
              <b>${player.adv}</b>

              <span class="adjust">
                <button class="mini" type="button"
                  data-action="adv-" aria-label="Odejmij przewagę">−</button>

                <button class="mini" type="button"
                  data-action="adv+" aria-label="Dodaj przewagę">+</button>
              </span>
            </div>
          </div>
        </div>

        <div class="right">
          <button
            class="delete"
            type="button"
            data-action="delete"
            aria-label="Usuń uczestnika"
          >×</button>

          <span class="tag">
            ${player.id === state.activeId ? "Aktywny" : "Uczestnik"}
          </span>
        </div>
      </article>
    `).join("");
  }

  function addPlayer(data) {
    const player = {
      id: createId(),
      name: data.name,
      initiative: data.initiative,
      hp: data.hp,
      adv: data.adv,
      order: Date.now() + Math.random()
    };

    state.players.push(player);

    if (!state.activeId) {
      state.activeId = player.id;
    }

    saveState();
    render();
  }

  function openModal() {
    modal.hidden = false;
    $("#pname").focus();
  }

  function closeModal() {
    modal.hidden = true;
  }

  // Otwieranie i zamykanie formularza

  $("#addBtn").addEventListener("click", openModal);

  $("#cancelBtn").addEventListener("click", closeModal);

  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) {
      closeModal();
    }
  });

  // Dodawanie gracza

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const name = $("#pname").value.trim();

    if (!name) {
      $("#pname").focus();
      return;
    }

    addPlayer({
      name,
      initiative: Number($("#pinit").value) || 0,
      hp: Math.max(0, Number($("#php").value) || 0),
      adv: Math.max(0, Number($("#padv").value) || 0)
    });

    form.reset();

    $("#pinit").value = 10;
    $("#php").value = 20;
    $("#padv").value = 0;

    closeModal();
  });

  // Obsługa przycisków na kartach graczy

  playersElement.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const card = button.closest(".player");

    const player = state.players.find(
      (item) => item.id === card.dataset.id
    );

    if (!player) return;

    switch (button.dataset.action) {
      case "delete":
        state.players = state.players.filter(
          (item) => item.id !== player.id
        );

        if (state.activeId === player.id) {
          state.activeId = sortedPlayers()[0]?.id || null;
        }
        break;

      case "hp+":
        player.hp += 1;
        break;

      case "hp-":
        player.hp = Math.max(0, player.hp - 1);
        break;

      case "adv+":
        player.adv += 1;
        break;

      case "adv-":
        player.adv = Math.max(0, player.adv - 1);
        break;
    }

    saveState();
    render();
  });

  // Edycja nazwy i inicjatywy

  playersElement.addEventListener("change", (event) => {
    const field = event.target.dataset.field;

    if (!field) return;

    const card = event.target.closest(".player");

    const player = state.players.find(
      (item) => item.id === card.dataset.id
    );

    if (!player) return;

    if (field === "initiative") {
      player.initiative = Number(event.target.value) || 0;
    }

    if (field === "name") {
      player.name = event.target.value.trim() || "Bez nazwy";
    }

    saveState();
    render();
  });

  // Następna osoba w kolejce

  $("#nextBtn").addEventListener("click", () => {
    const players = sortedPlayers();

    if (players.length === 0) return;

    const currentIndex = players.findIndex(
      (player) => player.id === state.activeId
    );

    const index = currentIndex < 0 ? 0 : currentIndex;

    if (index === players.length - 1) {
      // Koniec pełnego obrotu kolejki
      state.round += 1;
      state.activeId = players[0].id;
    } else {
      state.activeId = players[index + 1].id;
    }

    saveState();
    render();
  });

  // Reset licznika tury

  $("#resetBtn").addEventListener("click", () => {
    const confirmed = window.confirm(
      "Zresetować licznik tury i rozpocząć kolejkę od pierwszej osoby?"
    );

    if (!confirmed) return;

    state.round = 1;
    state.activeId = sortedPlayers()[0]?.id || null;

    saveState();
    render();
  });

  // Inicjalizacja aplikacji

  loadState();

  if (
    state.players.length &&
    !state.players.some((player) => player.id === state.activeId)
  ) {
    state.activeId = sortedPlayers()[0].id;
  }

  render();

})();
