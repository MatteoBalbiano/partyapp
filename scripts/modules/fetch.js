export async function loadQuestions() {
    const response = await fetch(new URL("../../data/data.json", import.meta.url));
    if (!response.ok) {
        throw new Error(`Die Aufgaben konnten nicht geladen werden (HTTP ${response.status}).`);
    }

    const data = await response.json();
    if (!Array.isArray(data) || data.length === 0) {
        throw new Error("Die Datei data/data.json enthält keine Aufgaben.");
    }

    const questions = data.map((item, index) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            throw new Error(`Aufgabe ${index + 1} muss ein Objekt sein.`);
        }

        const text = typeof item.text === "string" ? item.text.trim() : "";
        if (!text) {
            throw new Error(`Bei Aufgabe ${index + 1} fehlt das Feld „text“.`);
        }

        const category = typeof item.category === "string" && item.category.trim()
            ? item.category.trim()
            : "Pflicht";

        return { id: text, category, text };
    });

    if (new Set(questions.map((question) => question.id)).size !== questions.length) {
        throw new Error("Die Datei data/data.json enthält doppelte Fragen.");
    }

    return questions;
}

export async function loadMessages() {
    const response = await fetch(new URL("../../data/messages.json", import.meta.url));
    if (!response.ok) {
        throw new Error(`Die Sprüche konnten nicht geladen werden (HTTP ${response.status}).`);
    }

    const data = await response.json();
    if (
        !data
        || !Array.isArray(data.refusalMessages)
        || data.refusalMessages.length === 0
        || data.refusalMessages.some((message) => typeof message !== "string" || !message.trim())
        || typeof data.neutralPenaltyMessage !== "string"
        || typeof data.lastPlaceLabel !== "string"
        || typeof data.lastPlaceMessage !== "string"
    ) {
        throw new Error("Die Datei data/messages.json hat ein ungültiges Format.");
    }

    return data;
}
