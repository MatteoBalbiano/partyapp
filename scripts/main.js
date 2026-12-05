import { loadMessages, loadQuestions } from "./modules/fetch.js";
import {
    readGameData,
    readPlayers,
    writeGameData,
    writePlayers,
} from "./modules/storage.js";
import {
    animateLayoutShift,
    nextFrame,
    playElementAnimation,
    shuffle,
    wait,
} from "./modules/animations.js";
import { playRandomRefusalSound } from "./modules/sound-effects.js";
import {
    QUESTION_COOLDOWN_GAMES,
    drawQuestion,
    getAvailableQuestions,
    getNextPlayerState,
    randomPenaltyPoints,
    rankPlayers,
    recordCompletedGame,
} from "./modules/game-rules.js";
import {
    createTaskChallenge,
    formatChallengeDuration,
    personalizeTaskText,
} from "./modules/task-challenges.js";
const DEFAULT_ROUNDS = 5;
const COUNTDOWN_STAR_ANIMATIONS = [
    "is-star-drift",
    "is-star-orbit",
    "is-star-pulse",
    "is-star-sweep",
    "is-star-twinkle",
];
const NEXT_CARD_ANIMATIONS = [
    { exit: "is-slide-out", enter: "is-slide-in" },
    { exit: "is-slide-out", enter: "is-spring-in" },
    { exit: "is-slide-out", enter: "is-sway-in" },
    { exit: "is-slide-out", enter: "is-pop-left-in" },
    { exit: "is-slide-out", enter: "is-pop-right-in" },
    { exit: "is-slide-out", enter: "is-shimmer-in" },
    { exit: "is-slide-out", enter: "is-drift-in" },
];

const ui = {
    ingamePlayerControl: document.getElementById("ingame-player-control"),
    addPlayerButton: document.getElementById("add-player-btn"),
    pageHeader: document.getElementById("page-header"),
    pageMain: document.getElementById("game-main"),
    pageRound: document.getElementById("round-info"),
    roundCounter: document.getElementById("round-counter"),
    roundTotal: document.getElementById("round-total"),
    welcomeScreen: document.getElementById("welcome-screen"),
    showLobbyButton: document.getElementById("show-lobby"),
    appError: document.getElementById("app-error"),
    lobbyScreen: document.getElementById("lobby-screen"),
    lobbyAddPlayerButton: document.getElementById("lobby-add-player"),
    lobbyPlayerSummary: document.getElementById("lobby-player-summary"),
    beginGameButton: document.getElementById("begin-game"),
    openSettingsButton: document.getElementById("open-settings"),
    gameScreen: document.getElementById("game-screen"),
    taskCard: document.getElementById("task-card"),
    taskCategory: document.getElementById("task-category"),
    taskText: document.getElementById("task-text"),
    taskChallenge: document.getElementById("task-challenge"),
    taskChallengeLabel: document.getElementById("task-challenge-label"),
    taskChallengeValue: document.getElementById("task-challenge-value"),
    currentPlayer: document.getElementById("current-player"),
    skipButton: document.getElementById("btn-skip"),
    nextButton: document.getElementById("btn-next"),
    countdownScreen: document.getElementById("countdown-screen"),
    countdownRound: document.getElementById("countdown-round"),
    countdownNumber: document.getElementById("countdown-number"),
    countdownOverlay: document.getElementById("countdown-overlay"),
    countdownStars: [...document.querySelectorAll(".countdown-overlay__star")],
    penaltyScreen: document.getElementById("penalty-screen"),
    penaltyCard: document.getElementById("penalty-card"),
    penaltyPlayer: document.getElementById("penalty-player"),
    penaltyNumber: document.getElementById("penalty-number"),
    penaltyMessage: document.getElementById("penalty-message"),
    penaltyContinueButton: document.getElementById("penalty-continue"),
    resultsScreen: document.getElementById("results-screen"),
    resultsStars: [...document.querySelectorAll(".results-screen__star")],
    resultsSpotlight: document.getElementById("results-spotlight"),
    resultsSpotlightContent: document.getElementById("results-spotlight-content"),
    lastPlaceAward: document.getElementById("last-place-award"),
    playAgainButton: document.getElementById("play-again"),
    fullResults: document.getElementById("full-results"),
    backToLobbyButton: document.getElementById("back-to-lobby"),
    returnToMainMenuButton: document.getElementById("return-to-main-menu"),
    returnConfirmOverlay: document.getElementById("return-confirm-overlay"),
    returnConfirmCard: document.getElementById("return-confirm-card"),
    confirmReturnButton: document.getElementById("confirm-return-to-menu"),
    cancelReturnButton: document.getElementById("cancel-return-to-menu"),
    playerCardOverlay: document.getElementById("player-card-overlay"),
    playerCard: document.getElementById("player-card"),
    closePlayerCardButton: document.getElementById("close-player-card"),
    playerCardStatus: document.getElementById("player-card-status"),
    playerList: document.getElementById("player-list"),
    playerListEmpty: document.getElementById("player-list-empty"),
    playerListItemTemplate: document.getElementById("player-list-item-template"),
    playerListView: document.getElementById("player-list-view"),
    showPlayerFormButton: document.getElementById("show-player-form"),
    playerForm: document.getElementById("player-form"),
    playerNameInput: document.getElementById("player-name"),
    playerNameLabel: document.querySelector('label[for="player-name"]'),
    savePlayerButton: document.getElementById("save-player"),
    cancelPlayerFormButton: document.getElementById("cancel-player-form"),
    settingsOverlay: document.getElementById("settings-overlay"),
    settingsCard: document.getElementById("settings-card"),
    closeSettingsButton: document.getElementById("close-settings"),
    maxRoundsInput: document.getElementById("max-rounds"),
    maxRoundsValue: document.getElementById("max-rounds-value"),
    enableBanterInput: document.getElementById("enable-banter"),
    saveSettingsButton: document.getElementById("save-settings"),
};

const screens = {
    welcome: ui.welcomeScreen,
    lobby: ui.lobbyScreen,
    playing: ui.gameScreen,
    countdown: ui.countdownScreen,
    penalty: ui.penaltyScreen,
    results: ui.resultsScreen,
};

let questions = [];
let questionById = new Map();
let messages = null;
let questionPool = [];
let usedQuestionIds = [];
let questionHistory = [];
let activeGameId = null;
let players = [];
let playerStats = new Map();
let roundPlayers = [];
let activePlayerIndex = 0;
let roundNumber = 1;
let currentPlayerName = "";
let currentQuestion = null;
let taskChallenge = null;
let pendingPenaltyPoints = 0;
let pendingPenaltyMessage = "";
let currentPhase = "welcome";
let maxRounds = DEFAULT_ROUNDS;
let banterEnabled = true;
let isBusy = false;
let appReady = false;
let previousModalFocus = null;
let lastTransitionIndex = -1;
let editingPlayerName = null;
let isScreenTransitioning = false;
let isPlayerPanelTransitioning = false;
let isReturnConfirmationTransitioning = false;
const activeHeightAnimations = new WeakMap();

function setPlayerStatus(message = "", { animateSize = true } = {}) {
    const updateStatus = () => {
        ui.playerCardStatus.textContent = message;
    };
    if (animateSize) {
        animateHeightChange(ui.playerCard, updateStatus);
    } else {
        updateStatus();
    }

    if (message) {
        void playElementAnimation(ui.playerCardStatus, "is-status-entering", 500);
    }
}

function updatePlayerListStatus(options) {
    setPlayerStatus(
        players.length === 1 ? "Fügt mindestens einen weiteren Spieler hinzu!" : "",
        options,
    );
}

function measurePageLayout() {
    return [ui.pageHeader, ui.pageMain].map((element) => (
        element.getBoundingClientRect()
    ));
}

async function setScreen(name, prepareContent = () => {}, options = {}) {
    const nextScreen = screens[name];
    if (!nextScreen) {
        throw new Error(`Unbekannter Spielbildschirm: ${name}`);
    }

    if (isScreenTransitioning) {
        return false;
    }

    if (currentPhase === name) {
        document.body.classList.toggle(
            "is-game-active",
            name === "playing" || name === "penalty",
        );
        prepareContent();
        ui.returnToMainMenuButton.classList.toggle(
            "hidden",
            name !== "playing" && name !== "penalty",
        );
        persistGameState(name);
        updateGameButtons();
        return true;
    }

    isScreenTransitioning = true;
    const previousScreen = screens[currentPhase];
    const shouldShowRound = name === "playing" || name === "penalty";
    const shouldShowPlayerControl = shouldShowRound;
    const shouldShowCountdownOverlay = name === "countdown";
    const headerWasHidden = ui.pageHeader.classList.contains("is-countdown-hidden");
    const shouldHideHeader = name === "countdown";
    const roundWasVisible = !ui.pageRound.classList.contains("hidden");
    const playerControlWasVisible = !ui.ingamePlayerControl.classList.contains("hidden");
    const countdownOverlayWasVisible = !ui.countdownOverlay.classList.contains("hidden");
    const layoutBefore = measurePageLayout();
    const exitAnimations = [];

    try {
        if (previousScreen && !previousScreen.classList.contains("hidden")) {
            exitAnimations.push(playElementAnimation(previousScreen, "is-screen-exiting", 400));
        }
        if (shouldHideHeader && !headerWasHidden) {
            exitAnimations.push(
                playElementAnimation(ui.pageHeader, "is-header-content-exiting", 250)
                    .then(() => ui.pageHeader.classList.add("is-countdown-hidden")),
            );
        }
        if (roundWasVisible && !shouldShowRound) {
            exitAnimations.push(
                playElementAnimation(ui.pageRound, "is-header-content-exiting", 250)
                    .then(() => ui.pageRound.classList.add("hidden")),
            );
        }
        if (playerControlWasVisible && !shouldShowPlayerControl) {
            exitAnimations.push(playElementAnimation(
                ui.ingamePlayerControl,
                "is-chrome-exiting",
                250,
            ).then(() => ui.ingamePlayerControl.classList.add("hidden")));
        }
        if (countdownOverlayWasVisible && !shouldShowCountdownOverlay) {
            exitAnimations.push(playElementAnimation(ui.countdownOverlay, "is-screen-exiting", 400));
        }

        await Promise.all(exitAnimations);
        document.body.classList.toggle("is-countdown-active", shouldHideHeader);
        document.body.classList.toggle("is-game-active", shouldShowRound);
        currentPhase = name;
        prepareContent();

        Object.entries(screens).forEach(([screenName, element]) => {
            element.classList.toggle("hidden", screenName !== name);
        });

        ui.returnToMainMenuButton.classList.toggle(
            "hidden",
            name !== "playing" && name !== "penalty",
        );
        ui.pageRound.classList.toggle("hidden", !shouldShowRound);
        ui.ingamePlayerControl.classList.toggle("hidden", !shouldShowPlayerControl);
        ui.countdownOverlay.classList.toggle("hidden", !shouldShowCountdownOverlay);
        updateGameButtons();
        persistGameState(name);

        await nextFrame();
        const layoutAfter = measurePageLayout();
        const enterAnimations = [
            ...animateLayoutShift(
                [ui.pageHeader, ui.pageMain],
                layoutBefore,
                layoutAfter,
            ),
        ];
        if (!options.skipScreenEnterAnimation) {
            enterAnimations.push(playElementAnimation(nextScreen, "is-screen-entering", 500));
        }
        if (headerWasHidden && !shouldHideHeader) {
            ui.pageHeader.classList.remove("is-countdown-hidden");
            enterAnimations.push(playElementAnimation(
                ui.pageHeader,
                "is-header-content-entering",
                350,
            ));
        }
        if (!roundWasVisible && shouldShowRound) {
            enterAnimations.push(playElementAnimation(
                ui.pageRound,
                "is-header-content-entering",
                350,
            ));
        }
        if (!playerControlWasVisible && shouldShowPlayerControl) {
            enterAnimations.push(playElementAnimation(
                ui.ingamePlayerControl,
                "is-chrome-entering",
                350,
            ));
        }
        if (!countdownOverlayWasVisible && shouldShowCountdownOverlay) {
            enterAnimations.push(playElementAnimation(ui.countdownOverlay, "is-screen-entering", 500));
        }

        await Promise.all(enterAnimations);
        return true;
    } finally {
        isScreenTransitioning = false;
    }
}

function savePlayers(nextPlayers) {
    try {
        writePlayers(nextPlayers);
        return true;
    } catch (error) {
        console.error("Die Spielerliste konnte nicht gespeichert werden.", error);
        setPlayerStatus("Die Spielerliste konnte nicht gespeichert werden. Prüfe den lokalen Speicher deines Browsers.");
        return false;
    }
}

function showAppError(message) {
    ui.appError.textContent = message;
    ui.appError.classList.remove("hidden");
}

function clearAppError() {
    ui.appError.textContent = "";
    ui.appError.classList.add("hidden");
}

function saveStoredGameData(activeGame, history = questionHistory) {
    try {
        writeGameData(activeGame, history);
        return true;
    } catch (error) {
        console.error("Der Spielstand konnte nicht im lokalen Speicher gesichert werden.", error);
        showAppError("Der Spielstand konnte nicht gespeichert werden. Prüfe den Speicherplatz deines Browsers.");
        return false;
    }
}

function persistGameState(phase = currentPhase) {
    if (!activeGameId) {
        return true;
    }

    const snapshot = {
        gameId: activeGameId,
        phase,
        maxRounds,
        banterEnabled,
        players: [...players],
        playerStats: Object.fromEntries(
            [...playerStats].map(([name, stats]) => [name, { ...stats }]),
        ),
        roundPlayers: [...roundPlayers],
        activePlayerIndex,
        roundNumber,
        questionPoolIds: questionPool.map((question) => question.id),
        usedQuestionIds: [...usedQuestionIds],
        questionsAsked: usedQuestionIds.length,
        currentQuestionId: currentQuestion?.id ?? null,
        taskChallenge,
        pendingPenaltyPoints,
        pendingPenaltyMessage,
    };

    return saveStoredGameData(snapshot);
}

function clearActiveGame() {
    if (!saveStoredGameData(null)) {
        return false;
    }

    activeGameId = null;
    return true;
}

function restoreActiveGame(snapshot) {
    const phases = ["countdown", "playing", "penalty", "results"];
    const validPlayerNames = (names) => (
        Array.isArray(names)
        && names.every((name) => typeof name === "string" && name.trim())
        && new Set(names).size === names.length
    );
    if (
        !snapshot
        || typeof snapshot.gameId !== "string"
        || !snapshot.gameId
        || !phases.includes(snapshot.phase)
        || !Number.isInteger(snapshot.maxRounds)
        || snapshot.maxRounds < 1
        || snapshot.maxRounds > 20
        || typeof snapshot.banterEnabled !== "boolean"
        || !validPlayerNames(snapshot.players)
        || snapshot.players.length < 2
        || !validPlayerNames(snapshot.roundPlayers)
        || snapshot.roundPlayers.length < 2
        || snapshot.roundPlayers.some((name) => !snapshot.players.includes(name))
        || !Number.isInteger(snapshot.activePlayerIndex)
        || snapshot.activePlayerIndex < 0
        || snapshot.activePlayerIndex > snapshot.roundPlayers.length
        || !Number.isInteger(snapshot.roundNumber)
        || snapshot.roundNumber < 1
        || snapshot.roundNumber > snapshot.maxRounds + 1
        || !Array.isArray(snapshot.questionPoolIds)
        || !Array.isArray(snapshot.usedQuestionIds)
        || !Number.isInteger(snapshot.questionsAsked)
        || snapshot.questionsAsked !== snapshot.usedQuestionIds.length
        || snapshot.questionPoolIds.some((id) => !questionById.has(id))
        || snapshot.usedQuestionIds.some((id) => !questionById.has(id))
        || new Set(snapshot.questionPoolIds).size !== snapshot.questionPoolIds.length
        || new Set(snapshot.usedQuestionIds).size !== snapshot.usedQuestionIds.length
        || snapshot.questionPoolIds.some((id) => snapshot.usedQuestionIds.includes(id))
        || (snapshot.currentQuestionId !== null
            && !questionById.has(snapshot.currentQuestionId))
        || (snapshot.taskChallenge !== null
            && snapshot.taskChallenge !== undefined
            && (
                typeof snapshot.taskChallenge !== "object"
                || !["sips", "person", "sips-person"].includes(snapshot.taskChallenge.type)
                || (snapshot.taskChallenge.sips !== null
                    && (!Number.isInteger(snapshot.taskChallenge.sips)
                        || snapshot.taskChallenge.sips < 1
                        || snapshot.taskChallenge.sips > 3))
                || (snapshot.taskChallenge.durationSeconds !== null
                    && snapshot.taskChallenge.durationSeconds !== undefined
                    && (!Number.isInteger(snapshot.taskChallenge.durationSeconds)
                        || snapshot.taskChallenge.durationSeconds < 1
                        || snapshot.taskChallenge.durationSeconds > 300))
                || (snapshot.taskChallenge.person !== null
                    && (typeof snapshot.taskChallenge.person !== "string"
                        || !snapshot.players.includes(snapshot.taskChallenge.person)))
            ))
        || !snapshot.playerStats
        || typeof snapshot.playerStats !== "object"
        || snapshot.players.some((name) => {
            const stats = snapshot.playerStats[name];
            return !stats
                || !Number.isInteger(stats.completed)
                || stats.completed < 0
                || !Number.isInteger(stats.refusals)
                || stats.refusals < 0
                || !Number.isInteger(stats.penaltyPoints)
                || stats.penaltyPoints < 0;
        })
        || !Number.isInteger(snapshot.pendingPenaltyPoints)
        || snapshot.pendingPenaltyPoints < 0
        || snapshot.pendingPenaltyPoints > 5
        || typeof snapshot.pendingPenaltyMessage !== "string"
        || (snapshot.phase === "playing" && (
            snapshot.activePlayerIndex >= snapshot.roundPlayers.length
            || !snapshot.currentQuestionId
            || !snapshot.usedQuestionIds.includes(snapshot.currentQuestionId)
        ))
        || (snapshot.phase === "penalty" && (
            snapshot.activePlayerIndex >= snapshot.roundPlayers.length
            || snapshot.pendingPenaltyPoints < 1
            || !snapshot.pendingPenaltyMessage
        ))
        || (snapshot.phase === "results" && (
            snapshot.roundNumber !== snapshot.maxRounds + 1
            || snapshot.activePlayerIndex !== snapshot.roundPlayers.length
        ))
    ) {
        throw new Error("Der gespeicherte Spielstand ist ungültig und kann nicht fortgesetzt werden.");
    }

    activeGameId = snapshot.gameId;
    maxRounds = snapshot.maxRounds;
    banterEnabled = snapshot.banterEnabled;
    players = [...snapshot.players];
    playerStats = new Map(players.map((name) => [name, { ...snapshot.playerStats[name] }]));
    roundPlayers = [...snapshot.roundPlayers];
    activePlayerIndex = snapshot.activePlayerIndex;
    roundNumber = snapshot.roundNumber;
    questionPool = snapshot.questionPoolIds.map((id) => questionById.get(id));
    usedQuestionIds = [...snapshot.usedQuestionIds];
    currentQuestion = snapshot.currentQuestionId
        ? questionById.get(snapshot.currentQuestionId)
        : null;
    taskChallenge = snapshot.taskChallenge ?? null;
    currentPlayerName = roundPlayers[activePlayerIndex] ?? "";
    pendingPenaltyPoints = snapshot.pendingPenaltyPoints;
    pendingPenaltyMessage = snapshot.pendingPenaltyMessage;
}

function renderPlayerList() {
    ui.playerList.replaceChildren();
    ui.playerListEmpty.classList.toggle("hidden", players.length > 0);

    if (players.length === 0) {
        ui.playerList.append(ui.playerListEmpty);
        updateLobbySummary();
        return;
    }

    players.forEach((name) => {
        const item = ui.playerListItemTemplate.content.firstElementChild.cloneNode(true);
        item.querySelector(".player-list__name").textContent = name;

        const removeButton = item.querySelector(".player-list__remove");
        const editButton = item.querySelector(".player-list__edit");
        const isActiveGame = currentPhase === "playing" || currentPhase === "penalty";
        const isCurrentPlayer = name === roundPlayers[activePlayerIndex] && isActiveGame;
        const isMinimumRoster = players.length <= 2 && isActiveGame;
        removeButton.dataset.playerName = name;
        editButton.dataset.playerName = name;
        editButton.setAttribute("aria-label", `${name} bearbeiten`);
        removeButton.disabled = isCurrentPlayer || isMinimumRoster;
        removeButton.setAttribute(
            "aria-label",
            isCurrentPlayer
                ? `${name} ist gerade am Zug`
                : isMinimumRoster
                    ? "Während des Spiels müssen mindestens zwei Spieler bleiben"
                    : `${name} entfernen`,
        );

        ui.playerList.append(item);
    });
    
    updateLobbySummary();
}

function updateLobbySummary() {
    if (players.length < 2) {
        ui.lobbyPlayerSummary.textContent = players.length === 0
            ? "Fügt mindestens zwei Spieler hinzu, bevor ihr startet."
            : "Fügt noch einen Spieler hinzu, bevor ihr startet.";
    } else {
        const names = players.join(", ");
        ui.lobbyPlayerSummary.textContent = `${players.length} Spieler: ${names}`;
    }
    ui.beginGameButton.disabled = !appReady || players.length < 2 || isBusy;
}

function updateGameButtons() {
    const isPlaying = currentPhase === "playing";
    ui.nextButton.disabled = !isPlaying || !currentQuestion || isBusy;
    ui.skipButton.disabled = !isPlaying || !currentQuestion || isBusy;
    ui.returnToMainMenuButton.disabled = isBusy;
}

function updateSettingsDisplay() {
    const rounds = Number(ui.maxRoundsInput.value);
    ui.maxRoundsValue.value = `${rounds} ${rounds === 1 ? "Runde" : "Runden"}`;
}

async function animateModal(overlay, surface, open) {
    if (open) {
        overlay.classList.remove("hidden");
        await Promise.all([
            playElementAnimation(overlay, "is-overlay-entering", 400),
            playElementAnimation(surface, "is-modal-entering", 500),
        ]);
        return;
    }

    await Promise.all([
        playElementAnimation(overlay, "is-overlay-exiting", 350),
        playElementAnimation(surface, "is-modal-exiting", 350),
    ]);
    overlay.classList.add("hidden");
}

function animateElementHeight(element, startHeight, endHeight) {
    activeHeightAnimations.get(element)?.cancel();
    activeHeightAnimations.delete(element);

    if (
        startHeight === 0
        || Math.abs(endHeight - startHeight) < 1
        || window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
        return null;
    }

    const animation = element.animate(
        [{ height: `${startHeight}px` }, { height: `${endHeight}px` }],
        {
            duration: 380,
            easing: "cubic-bezier(0.22, 0.75, 0.25, 1)",
        },
    );
    activeHeightAnimations.set(element, animation);
    animation.addEventListener("finish", () => {
        if (activeHeightAnimations.get(element) === animation) {
            activeHeightAnimations.delete(element);
        }
    }, { once: true });
    return animation;
}

function waitForAnimation(animation) {
    if (!animation) {
        return Promise.resolve();
    }

    return animation.finished.catch((error) => {
        if (error.name !== "AbortError") {
            throw error;
        }
    });
}

function animateHeightChange(element, update) {
    const startHeight = element.getBoundingClientRect().height;
    update();
    const endHeight = element.getBoundingClientRect().height;
    return animateElementHeight(element, startHeight, endHeight);
}

async function revealPenaltyContinueButton() {
    const resizeAnimation = animateHeightChange(ui.penaltyCard, () => {
        ui.penaltyContinueButton.classList.remove("hidden");
    });
    await Promise.all([
        waitForAnimation(resizeAnimation),
        playElementAnimation(ui.penaltyContinueButton, "is-action-entering", 500),
    ]);
}

async function transitionPlayerPanel(nextPanel, preparePanel) {
    if (isPlayerPanelTransitioning) {
        return false;
    }
    isPlayerPanelTransitioning = true;
    const currentPanel = nextPanel === ui.playerForm ? ui.playerListView : ui.playerForm;
    const cardHeightBefore = ui.playerCard.getBoundingClientRect().height;

    try {
        await playElementAnimation(currentPanel, "is-panel-exiting", 300);
        currentPanel.classList.add("hidden");
        preparePanel();
        nextPanel.classList.remove("hidden");
        const cardHeightAfter = ui.playerCard.getBoundingClientRect().height;
        const resizeAnimation = animateElementHeight(
            ui.playerCard,
            cardHeightBefore,
            cardHeightAfter,
        );
        await Promise.all([
            waitForAnimation(resizeAnimation),
            playElementAnimation(nextPanel, "is-panel-entering", 400),
        ]);
        return true;
    } finally {
        isPlayerPanelTransitioning = false;
    }
}

async function openPlayerCard() {
    previousModalFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : ui.lobbyAddPlayerButton;
    renderPlayerList();
    ui.playerListView.classList.remove("hidden");
    ui.playerForm.classList.add("hidden");
    ui.playerNameInput.value = "";
    updatePlayerListStatus();
    await animateModal(ui.playerCardOverlay, ui.playerCard, true);
    ui.closePlayerCardButton.focus({ preventScroll: true });
}

async function closePlayerCard() {
    await animateModal(ui.playerCardOverlay, ui.playerCard, false);
    ui.playerListView.classList.remove("hidden");
    ui.playerForm.classList.add("hidden");
    setPlayerStatus("");
    restoreModalFocus();
}

async function openSettings() {
    previousModalFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : ui.openSettingsButton;
    ui.maxRoundsInput.value = String(maxRounds);
    ui.enableBanterInput.checked = banterEnabled;
    updateSettingsDisplay();
    await animateModal(ui.settingsOverlay, ui.settingsCard, true);
    ui.closeSettingsButton.focus({ preventScroll: true });
}

async function closeSettings() {
    await animateModal(ui.settingsOverlay, ui.settingsCard, false);
    restoreModalFocus();
}

function restoreModalFocus() {
    if (previousModalFocus instanceof HTMLElement && previousModalFocus.isConnected) {
        previousModalFocus.focus({ preventScroll: true });
    }
    previousModalFocus = null;
}

async function showPlayerForm() {
    const changed = await transitionPlayerPanel(ui.playerForm, () => {
        editingPlayerName = null;
        setPlayerStatus("", { animateSize: false });
        ui.playerNameInput.value = "";
        ui.playerNameLabel.textContent = "Name des Spielers";
        ui.savePlayerButton.textContent = "Hinzufügen";
    });
    if (changed) {
        ui.playerNameInput.focus({ preventScroll: true });
    }
}

async function editPlayer(name) {
    const changed = await transitionPlayerPanel(ui.playerForm, () => {
        editingPlayerName = name;
        setPlayerStatus("", { animateSize: false });
        ui.playerNameInput.value = name;
        ui.playerNameLabel.textContent = "Spielernamen bearbeiten";
        ui.savePlayerButton.textContent = "Speichern";
    });
    if (changed) {
        ui.playerNameInput.focus({ preventScroll: true });
        ui.playerNameInput.select();
    }
}

async function showPlayerList() {
    const changed = await transitionPlayerPanel(ui.playerListView, () => {
        editingPlayerName = null;
        updatePlayerListStatus({ animateSize: false });
        ui.playerNameInput.value = "";
        ui.playerNameLabel.textContent = "Name des Spielers";
        ui.savePlayerButton.textContent = "Hinzufügen";
    });
    if (changed) {
        ui.showPlayerFormButton.focus({ preventScroll: true });
    }
}

async function handlePlayerSubmit(event) {
    event.preventDefault();
    const name = ui.playerNameInput.value.trim();

    if (!name) {
        setPlayerStatus("Gib bitte einen Namen ein.");
        ui.playerNameInput.focus();
        return;
    }

    if (players.some((player) => (
        player !== editingPlayerName
        && player.toLocaleLowerCase() === name.toLocaleLowerCase()
    ))) {
        setPlayerStatus("Dieser Spieler ist bereits in der Liste.");
        ui.playerNameInput.focus();
        return;
    }

    const previousName = editingPlayerName;
    const isActiveGame = currentPhase === "playing" || currentPhase === "penalty";
    const nextPlayers = previousName
        ? players.map((player) => player === previousName ? name : player)
        : [...players, name];
    const remainingQuestions = (
        roundPlayers.length - activePlayerIndex - 1
        + (maxRounds - roundNumber) * nextPlayers.length
    );
    if (
        !previousName
        && isActiveGame
        && questionPool.length < remainingQuestions
    ) {
        setPlayerStatus("Es sind nicht genug Fragen ohne Wiederholung für einen weiteren Spieler übrig.");
        return;
    }

    if (!savePlayers(nextPlayers)) {
        return;
    }

    players = nextPlayers;
    if (previousName) {
        roundPlayers = roundPlayers.map((player) => player === previousName ? name : player);
        const stats = playerStats.get(previousName);
        playerStats.delete(previousName);
        if (stats) {
            playerStats.set(name, stats);
        }
        if (currentPlayerName === previousName) {
            currentPlayerName = name;
            ui.currentPlayer.textContent = name;
            if (currentPhase === "penalty") {
                ui.penaltyPlayer.textContent = `${name} zieht Strafpunkte`;
            }
        }
        if (taskChallenge?.person === previousName) {
            taskChallenge.person = name;
            if (currentQuestion) {
                ui.taskText.textContent = personalizeTaskText(currentQuestion.text, taskChallenge);
            }
            if (!ui.taskChallenge.classList.contains("hidden")) {
                renderTaskChallengeContent();
            }
        }
    } else if (currentPhase === "playing" || currentPhase === "penalty") {
        playerStats.set(name, { completed: 0, refusals: 0, penaltyPoints: 0 });
    }

    renderPlayerList();
    persistGameState(currentPhase);
    ui.playerNameInput.value = "";
    await showPlayerList();
}

async function handlePlayerRemove(event) {
    if (!(event.target instanceof Element)) {
        return;
    }

    const editButton = event.target.closest(".player-list__edit");
    if (editButton) {
        await editPlayer(editButton.dataset.playerName);
        return;
    }

    const removeButton = event.target.closest(".player-list__remove");
    if (!removeButton || removeButton.disabled) {
        return;
    }

    const name = removeButton.dataset.playerName;
    if (
        players.length <= 2
        && (currentPhase === "playing" || currentPhase === "penalty")
    ) {
        setPlayerStatus("Während des Spiels müssen mindestens zwei Spieler bleiben.");
        return;
    }

    const nextPlayers = players.filter((player) => player !== name);
    if (!savePlayers(nextPlayers)) {
        return;
    }

    const roundIndex = roundPlayers.indexOf(name);
    if (roundIndex >= 0) {
        roundPlayers.splice(roundIndex, 1);
        if (roundIndex < activePlayerIndex) {
            activePlayerIndex -= 1;
        }
    }

    players = nextPlayers;
    playerStats.delete(name);
    if (taskChallenge?.person === name) {
        const candidates = roundPlayers.filter((player) => player !== currentPlayerName);
        taskChallenge = candidates.length > 0
            ? { ...taskChallenge, person: candidates[Math.floor(Math.random() * candidates.length)] }
            : null;
        if (currentQuestion) {
            ui.taskText.textContent = personalizeTaskText(currentQuestion.text, taskChallenge);
        }
        await revealTaskChallenge();
    }
    renderPlayerList();
    updatePlayerListStatus();
    persistGameState(currentPhase);
}

function chooseNextCardAnimation() {
    const availableIndexes = NEXT_CARD_ANIMATIONS
        .map((_, index) => index)
        .filter((index) => index !== lastTransitionIndex);
    const selectedIndex = availableIndexes[Math.floor(Math.random() * availableIndexes.length)];
    lastTransitionIndex = selectedIndex;
    return NEXT_CARD_ANIMATIONS[selectedIndex];
}

function animateCard(animationClass) {
    return playElementAnimation(ui.taskCard, animationClass);
}

function chooseBanter() {
    const index = Math.floor(Math.random() * messages.refusalMessages.length);
    return messages.refusalMessages[index];
}

function animateRandomStars(stars) {
    const animations = shuffle([...COUNTDOWN_STAR_ANIMATIONS]);
    stars.forEach((star, index) => {
        star.classList.remove(...COUNTDOWN_STAR_ANIMATIONS);
        star.classList.add(animations[index]);
    });
}

async function showCountdown() {
    ui.countdownRound.textContent = `Runde ${roundNumber}`;
    ui.countdownNumber.classList.add("is-countdown-pending");
    animateRandomStars(ui.countdownStars);
    await setScreen("countdown");

    for (let number = 3; number >= 1; number -= 1) {
        ui.countdownNumber.textContent = String(number);
        ui.countdownNumber.classList.remove("is-countdown-pending");
        await playElementAnimation(ui.countdownNumber, "is-counting", 1000);
    }
}

function renderTaskChallengeContent() {
    if (!taskChallenge) {
        return;
    }

    if (taskChallenge.person && taskChallenge.sips === null) {
        ui.taskChallengeLabel.textContent = "Zufällige Person";
        ui.taskChallengeValue.textContent = taskChallenge.person;
    } else {
        const duration = taskChallenge.durationSeconds
            ? formatChallengeDuration(taskChallenge.durationSeconds)
            : "Aufgabenzeit";
        const person = taskChallenge.person ? `${taskChallenge.person} · ` : "";
        ui.taskChallengeLabel.textContent = `${person}${duration} · je Verstoß`;
        ui.taskChallengeValue.textContent = `${taskChallenge.sips} ${taskChallenge.sips === 1 ? "Schluck" : "Schlucke"}`;
    }
}

async function revealTaskChallenge() {
    ui.taskChallenge.classList.add("hidden");
    if (!taskChallenge) {
        return;
    }

    renderTaskChallengeContent();
    ui.taskChallenge.classList.remove("hidden");
    await playElementAnimation(ui.taskChallenge, "is-challenge-entering", 700);
}

function renderCurrentQuestion() {
    currentPlayerName = roundPlayers[activePlayerIndex];
    currentQuestion = drawQuestion(questionPool);
    taskChallenge = createTaskChallenge(currentQuestion.text, currentPlayerName, roundPlayers);
    usedQuestionIds.push(currentQuestion.id);
    ui.taskCategory.textContent = currentQuestion.category;
    ui.taskText.textContent = personalizeTaskText(currentQuestion.text, taskChallenge);
    ui.currentPlayer.textContent = currentPlayerName;
    ui.roundCounter.textContent = String(roundNumber);
    ui.roundTotal.textContent = `/ ${maxRounds}`;
}

async function enterCurrentQuestion(animationClass = null) {
    await setScreen("playing", () => {
        renderCurrentQuestion();
        renderPlayerList();
    }, { skipScreenEnterAnimation: Boolean(animationClass) });
    ui.taskCard.classList.remove("is-transition-hidden");
    if (animationClass) {
        await animateCard(animationClass);
    }
    await revealTaskChallenge();
}

async function beginGame() {
    if (isBusy || !appReady) {
        return;
    }

    if (players.length < 2) {
        openPlayerCard();
        setPlayerStatus("Fügt mindestens zwei Spieler hinzu, bevor ihr startet.");
        showAppError("Für eine Runde werden mindestens zwei Spieler benötigt.");
        return;
    }

    const availableQuestions = getAvailableQuestions(questions, questionHistory);
    const requiredQuestions = players.length * maxRounds;
    if (availableQuestions.length < requiredQuestions) {
        showAppError(
            `Für ${players.length} Spieler und ${maxRounds} Runden werden ${requiredQuestions} Fragen benötigt. `
            + `Wegen der 5-Spiele-Sperre sind derzeit nur ${availableQuestions.length} verfügbar.`,
        );
        return;
    }

    clearAppError();
    isBusy = true;
    roundNumber = 1;
    activePlayerIndex = 0;
    roundPlayers = [...players];
    questionPool = shuffle([...availableQuestions]);
    usedQuestionIds = [];
    activeGameId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    currentQuestion = null;
    taskChallenge = null;
    pendingPenaltyPoints = 0;
    pendingPenaltyMessage = "";
    playerStats = new Map(players.map((name) => [
        name,
        { completed: 0, refusals: 0, penaltyPoints: 0 },
    ]));
    updateLobbySummary();

    try {
        if (!persistGameState("countdown")) {
            activeGameId = null;
            return;
        }
        await showCountdown();
        await enterCurrentQuestion();
    } finally {
        isBusy = false;
        updateGameButtons();
    }
}

function moveToNextPlayer() {
    const nextState = getNextPlayerState({
        roundPlayers,
        activePlayerIndex,
        roundNumber,
        maxRounds,
        players,
    });
    activePlayerIndex = nextState.activePlayerIndex;
    roundNumber = nextState.roundNumber;
    roundPlayers = nextState.roundPlayers;
    return nextState.hasNextPlayer;
}

async function completeTurn() {
    if (isBusy || currentPhase !== "playing" || !currentQuestion) {
        return;
    }

    isBusy = true;
    updateGameButtons();
    playerStats.get(currentPlayerName).completed += 1;
    const transition = chooseNextCardAnimation();

    try {
        await animateCard(transition.exit);
        ui.taskCard.classList.add("is-transition-hidden");
        if (!moveToNextPlayer()) {
            await showResults();
            return;
        }
        await enterCurrentQuestion(transition.enter);
    } finally {
        isBusy = false;
        updateGameButtons();
    }
}

async function rollPenaltyPoints(points) {
    ui.penaltyNumber.classList.remove("is-landed");
    ui.penaltyNumber.classList.add("is-rolling");

    for (let tick = 0; tick < 16; tick += 1) {
        ui.penaltyNumber.textContent = String(randomPenaltyPoints());
        await wait(55 + tick * 5);
    }

    ui.penaltyNumber.classList.remove("is-rolling");
    ui.penaltyNumber.textContent = String(points);
    await playElementAnimation(ui.penaltyNumber, "is-landed", 800);
}

async function refuseTurn() {
    if (isBusy || currentPhase !== "playing" || !currentQuestion) {
        return;
    }

    isBusy = true;
    updateGameButtons();
    void playRandomRefusalSound().catch((error) => {
        console.error("Der Verweigerungssound konnte nicht abgespielt werden.", error);
        showAppError("Der Verweigerungssound konnte nicht abgespielt werden.");
    });
    currentQuestion = null;
    taskChallenge = null;
    const stats = playerStats.get(currentPlayerName);
    const points = randomPenaltyPoints();
    stats.refusals += 1;
    stats.penaltyPoints += points;
    pendingPenaltyPoints = points;
    pendingPenaltyMessage = banterEnabled
        ? chooseBanter()
        : messages.neutralPenaltyMessage;

    try {
        await animateCard("is-refusing");
        ui.taskCard.classList.add("is-transition-hidden");
        ui.penaltyPlayer.textContent = `${currentPlayerName} zieht Strafpunkte`;
        ui.penaltyMessage.textContent = pendingPenaltyMessage;
        ui.penaltyNumber.textContent = "?";
        ui.penaltyContinueButton.classList.add("hidden");
        ui.penaltyCard.classList.remove("is-transition-hidden", "is-entering", "is-leaving");
        await setScreen("penalty", () => {}, { skipScreenEnterAnimation: true });
        await playElementAnimation(ui.penaltyCard, "is-entering", 1000);
        await rollPenaltyPoints(points);
        await wait(2400);
        await revealPenaltyContinueButton();
        ui.penaltyContinueButton.focus();
    } finally {
        isBusy = false;
        updateGameButtons();
    }
}

function createResultEntry(player, rank, isLast) {
    const item = document.createElement("li");
    item.className = "full-results__row";
    if (rank <= 3) {
        item.classList.add(`is-place-${rank}`);
    }
    if (isLast) {
        item.classList.add("is-last");
    }

    const rankLabel = document.createElement("span");
    rankLabel.className = "full-results__rank";
    rankLabel.textContent = `${rank}.`;

    const name = document.createElement("strong");
    name.className = "full-results__name";
    name.textContent = player.name;

    const stats = document.createElement("span");
    stats.className = "full-results__stats";
    stats.textContent = `${player.completed} geschafft · ${player.refusals} verweigert · ${player.penaltyPoints} Punkte`;

    item.append(rankLabel, name, stats);
    return item;
}

async function spotlightResultEntry(entry, reducedMotion, rank) {
    ui.resultsSpotlightContent.replaceChildren(entry);
    ui.resultsSpotlight.classList.remove("is-place-1", "is-place-2", "is-place-3");
    ui.resultsSpotlight.classList.add(`is-place-${rank}`, "is-spotlight-active");
    ui.resultsSpotlight.classList.remove("hidden");
    entry.classList.add("is-spotlighting");

    let placeholder = null;
    try {
        await playElementAnimation(entry, "is-results-spotlight-entering", 850);
        await wait(reducedMotion ? 1000 : 750);

        placeholder = entry.cloneNode(true);
        placeholder.classList.remove("is-spotlighting");
        placeholder.setAttribute("aria-hidden", "true");
        placeholder.style.visibility = "hidden";
        ui.fullResults.append(placeholder);
        placeholder.scrollIntoView({ block: "center", inline: "nearest" });
        await wait(180);

        const source = entry.getBoundingClientRect();
        const destination = placeholder.getBoundingClientRect();
        const deltaX = destination.left - source.left;
        const deltaY = destination.top - source.top;
        const scaleX = destination.width / source.width;
        const scaleY = destination.height / source.height;
        const midpoints = {
            1: {
                x: deltaX * 0.38,
                y: deltaY * 0.38 - 26,
                scaleX: 1 + (scaleX - 1) * 0.38,
                scaleY: 1 + (scaleY - 1) * 0.38,
                rotate: -10,
            },
            2: {
                x: deltaX * 0.62,
                y: deltaY * 0.62 + 20,
                scaleX: 1 + (scaleX - 1) * 0.62,
                scaleY: 1 + (scaleY - 1) * 0.62,
                rotate: 12,
            },
            3: {
                x: deltaX * 0.46,
                y: deltaY * 0.46 - 18,
                scaleX: 1 + (scaleX - 1) * 0.46,
                scaleY: 1 + (scaleY - 1) * 0.46,
                rotate: -165,
            },
        }[rank];

        if (reducedMotion) {
            placeholder.replaceWith(entry);
            entry.classList.remove("is-spotlighting");
        } else {
            entry.style.position = "fixed";
            entry.style.top = `${source.top}px`;
            entry.style.left = `${source.left}px`;
            entry.style.width = `${source.width}px`;
            entry.style.height = `${source.height}px`;
            entry.style.margin = "0";
            entry.style.zIndex = "41";
            entry.style.transformOrigin = "top left";
            document.body.append(entry);
            ui.resultsSpotlight.classList.add("is-spotlight-settling");

            const flight = entry.animate(
                [
                    { transform: "translate3d(0, 0, 0) scale(1) rotate(0)", opacity: 1 },
                    {
                        offset: 0.55,
                        transform: `translate3d(${midpoints.x}px, ${midpoints.y}px, 0) `
                            + `scale(${midpoints.scaleX}, ${midpoints.scaleY}) rotate(${midpoints.rotate}deg)`,
                        opacity: 0.7,
                    },
                    {
                        transform: `translate3d(${deltaX}px, ${deltaY}px, 0) `
                            + `scale(${scaleX}, ${scaleY}) rotate(0)`,
                        opacity: 0.18,
                    },
                ],
                {
                    duration: 1100,
                    easing: "cubic-bezier(0.45, 0, 0.75, 0.35)",
                    fill: "forwards",
                },
            );
            await flight.finished;
            flight.cancel();
            placeholder.replaceWith(entry);
            entry.style.cssText = "";
            entry.classList.remove("is-spotlighting");
        }

        if (!reducedMotion) {
            await playElementAnimation(entry, "is-place-landing", 700);
        }
    } finally {
        ui.resultsSpotlight.classList.add("hidden");
        ui.resultsSpotlight.classList.remove(
            "is-place-1",
            "is-place-2",
            "is-place-3",
            "is-spotlight-active",
            "is-spotlight-settling",
        );
        entry.classList.remove("is-spotlighting");
        entry.style.cssText = "";
        if (placeholder?.isConnected) {
            placeholder.replaceWith(entry);
        } else if (entry.parentElement !== ui.fullResults) {
            ui.fullResults.append(entry);
        }
    }
}

async function showResults() {
    questionHistory = recordCompletedGame(questionHistory, activeGameId, usedQuestionIds);
    persistGameState("results");
    const ranking = rankPlayers(players, playerStats);
    animateRandomStars(ui.resultsStars);
    ui.fullResults.replaceChildren();
    ui.backToLobbyButton.classList.add("hidden");
    ui.playAgainButton.classList.add("hidden");
    if (ranking.length > 1) {
        const lastRank = ranking[ranking.length - 1].rank;
        const lastPlayers = ranking.filter((player) => player.rank === lastRank);
        ui.lastPlaceAward.textContent = lastRank > 1
            ? `${messages.lastPlaceLabel}: ${lastPlayers.map((player) => player.name).join(", ")} — ${messages.lastPlaceMessage}`
            : "";
    } else {
        ui.lastPlaceAward.textContent = "";
    }

    await setScreen("results");

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const highlightedCount = Math.min(3, ranking.length);
    for (let index = 0; index < highlightedCount; index += 1) {
        const rank = ranking[index].rank;
        const entry = createResultEntry(
            ranking[index],
            rank,
            rank === ranking[ranking.length - 1].rank && ranking.length > 1,
        );
        await spotlightResultEntry(entry, reducedMotion, rank);
        if (index < highlightedCount - 1) {
            await wait(450);
        }
    }

    const remainingEntries = ranking.slice(3).map((player) => {
        const entry = createResultEntry(
            player,
            player.rank,
            player.rank === ranking[ranking.length - 1].rank && ranking.length > 1,
        );
        ui.fullResults.append(entry);
        return entry;
    });
    if (!reducedMotion) {
        await Promise.all(remainingEntries.map((entry) => (
            playElementAnimation(entry, "is-results-tail-entering", 550)
        )));
    }

    ui.backToLobbyButton.classList.remove("hidden");
    ui.playAgainButton.classList.remove("hidden");
    await Promise.all([
        playElementAnimation(ui.playAgainButton, "is-action-entering", 400),
        playElementAnimation(ui.backToLobbyButton, "is-action-entering", 400),
    ]);
    ui.playAgainButton.focus({ preventScroll: true });
}

async function continueAfterPenalty() {
    if (isBusy || currentPhase !== "penalty") {
        return;
    }

    isBusy = true;
    ui.penaltyContinueButton.disabled = true;

    try {
        await playElementAnimation(ui.penaltyCard, "is-leaving", 700);
        ui.penaltyCard.classList.add("is-transition-hidden");
        pendingPenaltyPoints = 0;
        pendingPenaltyMessage = "";
        if (!moveToNextPlayer()) {
            await showResults();
            return;
        }

        const transition = chooseNextCardAnimation();
        await enterCurrentQuestion(transition.enter);
    } finally {
        isBusy = false;
        ui.penaltyContinueButton.disabled = false;
        updateGameButtons();
    }
}

async function openLobby() {
    updateLobbySummary();
    await setScreen("lobby");
    ui.openSettingsButton.focus({ preventScroll: true });
}

async function returnToLobby() {
    if (!clearActiveGame()) {
        return;
    }

    await openLobby();
}

async function openReturnConfirmation() {
    if (
        isBusy
        || (currentPhase !== "playing" && currentPhase !== "penalty")
        || isReturnConfirmationTransitioning
    ) {
        return;
    }

    previousModalFocus = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : ui.returnToMainMenuButton;
    isReturnConfirmationTransitioning = true;
    try {
        await animateModal(ui.returnConfirmOverlay, ui.returnConfirmCard, true);
        ui.cancelReturnButton.focus({ preventScroll: true });
    } finally {
        isReturnConfirmationTransitioning = false;
    }
}

async function closeReturnConfirmation() {
    if (
        isReturnConfirmationTransitioning
        || ui.returnConfirmOverlay.classList.contains("hidden")
    ) {
        return;
    }

    isReturnConfirmationTransitioning = true;
    try {
        await animateModal(ui.returnConfirmOverlay, ui.returnConfirmCard, false);
        restoreModalFocus();
    } finally {
        isReturnConfirmationTransitioning = false;
    }
}

async function confirmReturnToMainMenu() {
    if (
        isReturnConfirmationTransitioning
        || ui.returnConfirmOverlay.classList.contains("hidden")
    ) {
        return;
    }

    isReturnConfirmationTransitioning = true;
    try {
        await animateModal(ui.returnConfirmOverlay, ui.returnConfirmCard, false);
        if (!clearActiveGame()) {
            restoreModalFocus();
            return;
        }

        previousModalFocus = null;
        currentQuestion = null;
        taskChallenge = null;
        ui.taskChallenge.classList.add("hidden");
        pendingPenaltyPoints = 0;
        pendingPenaltyMessage = "";
        await setScreen("welcome");
        ui.showLobbyButton.focus({ preventScroll: true });
    } finally {
        isReturnConfirmationTransitioning = false;
    }
}

function trapModalFocus(event) {
    let modal = null;
    if (!ui.returnConfirmOverlay.classList.contains("hidden")) {
        modal = ui.returnConfirmOverlay;
    } else if (!ui.playerCardOverlay.classList.contains("hidden")) {
        modal = ui.playerCardOverlay;
    } else if (!ui.settingsOverlay.classList.contains("hidden")) {
        modal = ui.settingsOverlay;
    } else {
        return;
    }

    if (event.key === "Escape") {
        if (modal === ui.returnConfirmOverlay) {
            closeReturnConfirmation();
        } else if (modal === ui.playerCardOverlay) {
            closePlayerCard();
        } else {
            closeSettings();
        }
        return;
    }

    if (event.key !== "Tab") {
        return;
    }

    const focusable = [...modal.querySelectorAll(
        'button:not(:disabled), input:not(:disabled)',
    )].filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) {
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

function renderRestoredQuestion() {
    if (!currentQuestion) {
        throw new Error("Im gespeicherten Spielstand fehlt die aktuelle Frage.");
    }

    currentPlayerName = roundPlayers[activePlayerIndex];
    ui.taskCategory.textContent = currentQuestion.category;
    ui.taskText.textContent = personalizeTaskText(currentQuestion.text, taskChallenge);
    ui.currentPlayer.textContent = currentPlayerName;
    ui.roundCounter.textContent = String(roundNumber);
    ui.roundTotal.textContent = `/ ${maxRounds}`;
    ui.taskChallenge.classList.add("hidden");
    renderPlayerList();
}

async function resumeSavedGame(snapshot) {
    restoreActiveGame(snapshot);
    renderPlayerList();
    updateLobbySummary();

    if (snapshot.phase === "countdown") {
        await showCountdown();
        await enterCurrentQuestion();
        return;
    }

    if (snapshot.phase === "playing") {
        await setScreen("playing", renderRestoredQuestion);
        await revealTaskChallenge();
        return;
    }

    if (snapshot.phase === "penalty") {
        ui.penaltyContinueButton.classList.add("hidden");
        await setScreen("penalty", () => {
            currentPlayerName = roundPlayers[activePlayerIndex];
            ui.penaltyPlayer.textContent = `${currentPlayerName} zieht Strafpunkte`;
            ui.penaltyMessage.textContent = pendingPenaltyMessage;
            ui.penaltyNumber.classList.remove("is-rolling", "is-landed");
            ui.penaltyNumber.textContent = String(pendingPenaltyPoints);
            ui.penaltyContinueButton.disabled = false;
            renderPlayerList();
        });
        await revealPenaltyContinueButton();
        return;
    }

    await showResults();
}

async function init() {
    let storedGameData = { activeGame: null, questionHistory: [] };
    try {
        [questions, messages] = await Promise.all([loadQuestions(), loadMessages()]);
        questionById = new Map(questions.map((question) => [question.id, question]));
        appReady = true;
        ui.showLobbyButton.disabled = false;
        clearAppError();
    } catch (error) {
        console.error("Das Spiel konnte nicht vorbereitet werden.", error);
        showAppError(error.message);
        ui.showLobbyButton.disabled = true;
    }

    try {
        players = readPlayers();
    } catch (error) {
        console.error("Die gespeicherte Spielerliste konnte nicht geladen werden.", error);
        players = [];
        setPlayerStatus("Die gespeicherte Spielerliste konnte nicht geladen werden. Fügt die Spieler bitte erneut hinzu.");
    }

    try {
        storedGameData = readGameData();
        if (storedGameData.questionHistory.length > QUESTION_COOLDOWN_GAMES) {
            throw new Error("Der gespeicherte Spielverlauf enthält zu viele Spiele.");
        }
        questionHistory = storedGameData.questionHistory;
    } catch (error) {
        console.error("Der gespeicherte Spielverlauf konnte nicht geladen werden.", error);
        showAppError(error.message);
    }

    renderPlayerList();
    updateLobbySummary();
    if (storedGameData.activeGame && appReady) {
        try {
            await resumeSavedGame(storedGameData.activeGame);
        } catch (error) {
            console.error("Der gespeicherte Spielstand konnte nicht fortgesetzt werden.", error);
            activeGameId = null;
            saveStoredGameData(null);
            showAppError("Der gespeicherte Spielstand konnte nicht fortgesetzt werden. Starte bitte ein neues Spiel.");
            await setScreen("welcome");
        }
    } else {
        await setScreen("welcome");
    }
}

ui.showLobbyButton.addEventListener("click", openLobby);
ui.openSettingsButton.addEventListener("click", openSettings);
ui.closeSettingsButton.addEventListener("click", closeSettings);
ui.saveSettingsButton.addEventListener("click", () => {
    maxRounds = Number(ui.maxRoundsInput.value);
    banterEnabled = ui.enableBanterInput.checked;
    closeSettings();
});
ui.maxRoundsInput.addEventListener("input", updateSettingsDisplay);
ui.beginGameButton.addEventListener("click", beginGame);
ui.addPlayerButton.addEventListener("click", openPlayerCard);
ui.lobbyAddPlayerButton.addEventListener("click", openPlayerCard);
ui.closePlayerCardButton.addEventListener("click", closePlayerCard);
ui.showPlayerFormButton.addEventListener("click", showPlayerForm);
ui.cancelPlayerFormButton.addEventListener("click", showPlayerList);
ui.playerForm.addEventListener("submit", handlePlayerSubmit);
ui.playerList.addEventListener("click", handlePlayerRemove);
ui.nextButton.addEventListener("click", completeTurn);
ui.skipButton.addEventListener("click", refuseTurn);
ui.penaltyContinueButton.addEventListener("click", continueAfterPenalty);
ui.playAgainButton.addEventListener("click", beginGame);
ui.backToLobbyButton.addEventListener("click", returnToLobby);
ui.returnToMainMenuButton.addEventListener("click", openReturnConfirmation);
ui.confirmReturnButton.addEventListener("click", confirmReturnToMainMenu);
ui.cancelReturnButton.addEventListener("click", closeReturnConfirmation);

ui.playerCardOverlay.addEventListener("click", (event) => {
    if (event.target === ui.playerCardOverlay) {
        closePlayerCard();
    }
});
ui.settingsOverlay.addEventListener("click", (event) => {
    if (event.target === ui.settingsOverlay) {
        closeSettings();
    }
});
document.addEventListener("keydown", trapModalFocus);

init();
