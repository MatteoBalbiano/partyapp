let sharedAudioContext = null;

function randomBetween(minimum, maximum) {
    return minimum + Math.random() * (maximum - minimum);
}

function getAudioContext() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
        throw new Error("Dieser Browser unterstützt keine Audioeffekte.");
    }

    if (!sharedAudioContext || sharedAudioContext.state === "closed") {
        sharedAudioContext = new AudioContextConstructor();
    }

    return sharedAudioContext;
}

function createNoiseBuffer(context, duration) {
    const frameCount = Math.ceil(context.sampleRate * duration);
    const buffer = context.createBuffer(1, frameCount, context.sampleRate);
    const samples = buffer.getChannelData(0);

    for (let index = 0; index < frameCount; index += 1) {
        samples[index] = Math.random() * 2 - 1;
    }

    return buffer;
}

function playNoiseBurst(context, buffer, startTime, duration, cutoff, volume) {
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(cutoff, startTime);
    filter.Q.setValueAtTime(0.8, startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    source.buffer = buffer;
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(context.destination);
    source.addEventListener("ended", () => {
        source.disconnect();
        filter.disconnect();
        envelope.disconnect();
    }, { once: true });
    source.start(startTime);
    source.stop(startTime + duration);
}

function playRumble(context, startTime, duration, volume) {
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    const wobble = context.createOscillator();
    const wobbleDepth = context.createGain();
    const startFrequency = randomBetween(48, 85);

    oscillator.type = Math.random() < 0.5 ? "sawtooth" : "triangle";
    oscillator.frequency.setValueAtTime(startFrequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(
        randomBetween(28, 42),
        startTime + duration,
    );
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(randomBetween(230, 430), startTime);
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.03);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    wobble.frequency.setValueAtTime(randomBetween(9, 17), startTime);
    wobbleDepth.gain.setValueAtTime(randomBetween(7, 15), startTime);

    oscillator.connect(filter);
    filter.connect(envelope);
    envelope.connect(context.destination);
    wobble.connect(wobbleDepth);
    wobbleDepth.connect(oscillator.frequency);

    const cleanup = () => {
        oscillator.disconnect();
        filter.disconnect();
        envelope.disconnect();
        wobble.disconnect();
        wobbleDepth.disconnect();
    };
    oscillator.addEventListener("ended", cleanup, { once: true });
    oscillator.start(startTime);
    wobble.start(startTime);
    oscillator.stop(startTime + duration);
    wobble.stop(startTime + duration);
}

function playBubble(context, startTime, duration, volume) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const startFrequency = randomBetween(75, 145);

    oscillator.type = Math.random() < 0.5 ? "sine" : "triangle";
    oscillator.frequency.setValueAtTime(startFrequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(
        randomBetween(42, 75),
        startTime + duration,
    );
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.01);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.addEventListener("ended", () => {
        oscillator.disconnect();
        envelope.disconnect();
    }, { once: true });
    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
}

export async function playRandomRefusalSound() {
    const context = getAudioContext();
    if (context.state === "suspended") {
        await context.resume();
    }

    const startTime = context.currentTime + 0.01;
    const noise = createNoiseBuffer(context, 0.9);
    const style = Math.floor(Math.random() * 3);

    if (style === 0) {
        const duration = randomBetween(0.4, 0.75);
        playRumble(context, startTime, duration, 0.11);
        playNoiseBurst(context, noise, startTime, duration, 520, 0.045);
        return;
    }

    if (style === 1) {
        const bubbleCount = Math.floor(randomBetween(4, 8));
        for (let index = 0; index < bubbleCount; index += 1) {
            const offset = index * randomBetween(0.075, 0.12);
            playBubble(
                context,
                startTime + offset,
                randomBetween(0.09, 0.17),
                randomBetween(0.045, 0.09),
            );
        }
        playNoiseBurst(context, noise, startTime, 0.65, 760, 0.035);
        return;
    }

    const duration = randomBetween(0.45, 0.8);
    playNoiseBurst(context, noise, startTime, duration, 340, 0.08);
    playRumble(context, startTime + 0.04, duration * 0.8, 0.07);
    playBubble(context, startTime + duration * 0.62, 0.16, 0.05);
}
