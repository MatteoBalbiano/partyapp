export const PLAYER_STORAGE_KEY = "pflicht-party-players";
export const GAME_STORAGE_KEY = "pflicht-party-game-state";

export function readPlayers() {
    const savedPlayers = window.localStorage.getItem(PLAYER_STORAGE_KEY);
    if (savedPlayers === null) {
        return [];
    }

    const parsedPlayers = JSON.parse(savedPlayers);
    if (
        !Array.isArray(parsedPlayers)
        || parsedPlayers.some((name) => typeof name !== "string" || !name.trim())
    ) {
        throw new Error("Die gespeicherte Spielerliste hat ein ungültiges Format.");
    }

    return [...new Set(parsedPlayers.map((name) => name.trim()))];
}

export function writePlayers(players) {
    window.localStorage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(players));
}

export function readGameData() {
    const stored = window.localStorage.getItem(GAME_STORAGE_KEY);
    if (stored === null) {
        return { activeGame: null, questionHistory: [] };
    }

    const data = JSON.parse(stored);
    if (
        !data
        || data.version !== 1
        || (data.activeGame !== null && typeof data.activeGame !== "object")
        || !Array.isArray(data.questionHistory)
        || data.questionHistory.some((game) => (
            !game
            || typeof game.gameId !== "string"
            || !game.gameId
            || !Array.isArray(game.questionIds)
            || game.questionIds.some((id) => typeof id !== "string")
        ))
    ) {
        throw new Error("Der gespeicherte Spielstand ist beschädigt oder hat ein ungültiges Format.");
    }

    return data;
}

export function writeGameData(activeGame, questionHistory) {
    window.localStorage.setItem(GAME_STORAGE_KEY, JSON.stringify({
        version: 1,
        activeGame,
        questionHistory,
    }));
}
