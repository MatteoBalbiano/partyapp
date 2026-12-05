export const QUESTION_COOLDOWN_GAMES = 5;

export function drawQuestion(questionPool) {
    const question = questionPool.pop();
    if (!question) {
        throw new Error("Für dieses Spiel sind keine weiteren Fragen ohne Wiederholung verfügbar.");
    }
    return question;
}

export function getAvailableQuestions(questions, questionHistory) {
    const blockedQuestionIds = new Set(
        questionHistory
            .slice(-QUESTION_COOLDOWN_GAMES)
            .flatMap((game) => game.questionIds),
    );
    return questions.filter((question) => !blockedQuestionIds.has(question.id));
}

export function recordCompletedGame(questionHistory, gameId, usedQuestionIds) {
    if (!gameId || questionHistory.some((game) => game.gameId === gameId)) {
        return questionHistory;
    }

    return [
        ...questionHistory,
        { gameId, questionIds: [...usedQuestionIds] },
    ].slice(-QUESTION_COOLDOWN_GAMES);
}

export function getNextPlayerState({
    roundPlayers,
    activePlayerIndex,
    roundNumber,
    maxRounds,
    players,
}) {
    const nextPlayerIndex = activePlayerIndex + 1;
    if (nextPlayerIndex < roundPlayers.length) {
        return {
            hasNextPlayer: true,
            activePlayerIndex: nextPlayerIndex,
            roundNumber,
            roundPlayers,
        };
    }

    const nextRoundNumber = roundNumber + 1;
    if (nextRoundNumber > maxRounds) {
        return {
            hasNextPlayer: false,
            activePlayerIndex: nextPlayerIndex,
            roundNumber: nextRoundNumber,
            roundPlayers,
        };
    }

    const nextRoundPlayers = [...players];
    return {
        hasNextPlayer: nextRoundPlayers.length > 0,
        activePlayerIndex: 0,
        roundNumber: nextRoundNumber,
        roundPlayers: nextRoundPlayers,
    };
}

export function rankPlayers(players, playerStats) {
    const ranking = players
        .map((name, originalIndex) => ({
            name,
            originalIndex,
            ...playerStats.get(name),
        }))
        .sort((left, right) => (
            right.completed - left.completed
            || left.originalIndex - right.originalIndex
        ));

    let rank = 0;
    return ranking.map((player, index) => {
        if (index === 0 || player.completed !== ranking[index - 1].completed) {
            rank = index + 1;
        }
        return { ...player, rank };
    });
}

export function randomPenaltyPoints() {
    return Math.floor(Math.random() * 5) + 1;
}
