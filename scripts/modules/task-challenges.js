const MAX_CHALLENGE_SECONDS = 5 * 60;
const NUMBER_WORDS = {
    ein: 1,
    eine: 1,
    einer: 1,
    einen: 1,
    zwei: 2,
    drei: 3,
    vier: 4,
    fünf: 5,
    sechs: 6,
    sieben: 7,
    acht: 8,
    neun: 9,
    zehn: 10,
};

function randomInt(minimum, maximum) {
    return Math.floor(Math.random() * (maximum - minimum + 1)) + minimum;
}

function getTaskDurationSeconds(text) {
    const minuteMatch = text.match(/\b(\d+|ein|eine|einer|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)\s*minuten?\b/i);
    if (minuteMatch) {
        const minutes = Number(minuteMatch[1]) || NUMBER_WORDS[minuteMatch[1].toLocaleLowerCase("de")];
        return Math.min(minutes * 60, MAX_CHALLENGE_SECONDS);
    }

    const secondMatch = text.match(/\b(\d+|ein|eine|einer|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)\s*sekunden?\b/i);
    if (secondMatch) {
        const seconds = Number(secondMatch[1]) || NUMBER_WORDS[secondMatch[1].toLocaleLowerCase("de")];
        return Math.min(seconds, MAX_CHALLENGE_SECONDS);
    }

    if (/\beine?\s+minute\b/i.test(text)) {
        return 60;
    }
    if (/\beine?\s+halbe\s+minute\b/i.test(text)) {
        return 30;
    }

    return null;
}

function hasInterpersonalTarget(text) {
    const hasSingleTarget = /\b(?:einem|einen|eines|eine|einer)\s+mitspieler(?:in)?\b|\beines Mitspielers\b|\bmitspieler(?:in)? deiner wahl\b|\bperson deiner wahl\b|\bperson aus der runde\b/i.test(text);
    const namesEveryone = /\b(?:jeden|jede|jedem|jeder|alle)\s+mitspieler(?:in)?\b/i.test(text);
    const startsWithAction = /^(?:gib|küsse|nimm|umarme|wirf|lass|halte|tanze|kuschel\w*|massiere|tätschle|schau|mache|mach|sage|gratul\w*|streichel|streichle|erfinde|schicke|sing|spiele|zeichne|rappe|imitiere|ernenne|fordere|lege|drücke|besiegle|schreibe|erkenne)\b/i.test(text);

    return hasSingleTarget && !namesEveryone && startsWithAction;
}

export function createTaskChallenge(questionText, currentPlayerName, players) {
    const hasPenaltyPerMistake = /\b(?:trinkst du|trinkt|kostet dich)\b/i.test(questionText)
        && /\bschluck/i.test(questionText);
    const specifiedDuration = getTaskDurationSeconds(questionText);
    const isOngoingRule = /\b(?:bei jedem|bei jeder|vor jedem|jeden Satz|jedem Satz|jedem Mitspieler|jeden Mitspieler|jedes Mal|kein einziges Mal|sprich nur|trinke nur|sage weder|benutze .+ nicht|schaue nicht)\b/i.test(questionText);
    let sips = null;
    let durationSeconds = null;

    if (hasPenaltyPerMistake && (specifiedDuration !== null || isOngoingRule)) {
        sips = randomInt(1, 3);
        durationSeconds = specifiedDuration
            ?? randomInt(1, MAX_CHALLENGE_SECONDS / 60) * 60;
    }

    let person = null;
    if (hasInterpersonalTarget(questionText)) {
        const candidates = players.filter((name) => name !== currentPlayerName);
        if (candidates.length > 0) {
            person = candidates[randomInt(0, candidates.length - 1)];
        }
    }

    if (sips === null && person === null) {
        return null;
    }

    return {
        type: sips !== null && person !== null
            ? "sips-person"
            : sips !== null
                ? "sips"
                : "person",
        sips,
        durationSeconds,
        person,
    };
}

export function personalizeTaskText(questionText, taskChallenge) {
    let text = questionText;
    if (taskChallenge?.durationSeconds) {
        text = text.replace(
            /\b(?:\d+|ein|eine|einer|einen|zwei|drei|vier|fünf|sechs|sieben|acht|neun|zehn)\s*(?:minuten?|sekunden?)\b|\beine?\s+minute\b/i,
            formatChallengeDuration(taskChallenge.durationSeconds),
        );
    }

    if (taskChallenge?.person) {
        text = text
            .replace(/\beiner Person deiner Wahl\b/gi, taskChallenge.person)
            .replace(/\beine Person deiner Wahl\b/gi, taskChallenge.person)
            .replace(/\bPerson deiner Wahl\b/gi, taskChallenge.person)
            .replace(/\bPerson aus der Runde\b/gi, taskChallenge.person)
            .replace(/\bMitspieler(?:in)? deiner Wahl\b/gi, taskChallenge.person)
            .replace(/\beinem Mitspieler(?:in)?\b/gi, taskChallenge.person)
            .replace(/\beinen Mitspieler(?:in)?\b/gi, taskChallenge.person)
            .replace(/\beines Mitspielers\b/gi, `von ${taskChallenge.person}`);
    }

    if (taskChallenge?.sips !== null && taskChallenge?.sips !== undefined) {
        const sipCount = taskChallenge.sips;
        text = text.replace(/\beinen (weiteren )?Schluck\b/gi, (_match, further) => {
            if (further) {
                return `${sipCount} ${sipCount === 1 ? "weiteren Schluck" : "weitere Schlucke"}`;
            }
            return `${sipCount} ${sipCount === 1 ? "Schluck" : "Schlucke"}`;
        });
    }

    return text;
}

export function formatChallengeDuration(durationSeconds) {
    if (durationSeconds >= 60) {
        const minutes = Math.floor(durationSeconds / 60);
        return `${minutes} ${minutes === 1 ? "Minute" : "Minuten"}`;
    }

    return `${durationSeconds} ${durationSeconds === 1 ? "Sekunde" : "Sekunden"}`;
}
