export const CARD_ANIMATION_FALLBACK_MS = 1400;

export function wait(milliseconds) {
    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

export function nextFrame() {
    return new Promise((resolve) => window.requestAnimationFrame(resolve));
}

export function animateLayoutShift(elements, before, after) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return elements.map(() => Promise.resolve());
    }

    return elements.map((element, index) => {
        const offsetX = before[index].left - after[index].left;
        const offsetY = before[index].top - after[index].top;
        if (Math.abs(offsetX) < 1 && Math.abs(offsetY) < 1) {
            return Promise.resolve();
        }

        return element.animate(
            [
                { transform: `translate3d(${offsetX}px, ${offsetY}px, 0)` },
                { transform: "translate3d(0, 0, 0)" },
            ],
            {
                duration: 380,
                easing: "cubic-bezier(0.22, 0.75, 0.25, 1)",
            },
        ).finished;
    });
}

export function playElementAnimation(
    element,
    animationClass,
    fallback = CARD_ANIMATION_FALLBACK_MS,
) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        let timeoutId;
        let finished = false;

        const finish = () => {
            if (finished) {
                return;
            }
            finished = true;
            window.clearTimeout(timeoutId);
            element.removeEventListener("animationend", handleAnimationEnd);
            element.classList.remove(animationClass);
            resolve();
        };

        const handleAnimationEnd = (event) => {
            if (event.target === element) {
                finish();
            }
        };

        element.addEventListener("animationend", handleAnimationEnd);
        element.classList.remove(animationClass);
        void element.offsetWidth;
        element.classList.add(animationClass);
        timeoutId = window.setTimeout(finish, fallback);
    });
}

export function shuffle(items) {
    for (let index = items.length - 1; index > 0; index -= 1) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
    }
    return items;
}
