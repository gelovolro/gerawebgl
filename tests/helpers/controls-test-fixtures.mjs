import { KEYBOARD_CONTROLS_TEST_DOM, KEYBOARD_CONTROLS_TEST_EVENTS } from '../test-constants/keyboard-controls.js';

/**
 * Minimal synchronous 'EventTarget' used to exercise control event handlers.
 */
class FakeControlsEventTarget {

    /**
     * Event listener sets indexed by the DOM event name.
     *
     * @type {Map<string, Set<Function>>}
     * @private
     */
    #listeners = new Map();

    addEventListener(type, handler) {
        if (!this.#listeners.has(type)) {
            this.#listeners.set(type, new Set());
        }

        this.#listeners.get(type).add(handler);
    }

    removeEventListener(type, handler) {
        this.#listeners.get(type)?.delete(handler);
    }

    dispatch(type, properties = {}) {
        const event = {
            type,
            target           : this,
            defaultPrevented : false,
            preventDefault() {
                this.defaultPrevented = true;
            },
            ...properties
        };

        this.dispatchRaw(type, event);
        return event;
    }

    dispatchRaw(type, event) {
        for (const handler of [...(this.#listeners.get(type) ?? [])]) {
            handler(event);
        }
    }

    listenerCount(type) {
        return this.#listeners.get(type)?.size ?? KEYBOARD_CONTROLS_TEST_DOM.NO_LISTENERS;
    }
}

/**
 * DOM element with pointer capture and editable-target state for controls tests.
 */
class FakeControlsElement extends FakeControlsEventTarget {

    /**
     * Pointer identifiers currently captured by this element.
     *
     * @type {Set<number>}
     * @private
     */
    #capturedPointers = new Set();

    style             = { touchAction: KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TOUCH_ACTION };
    tagName           = KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TAG;
    isContentEditable = false;
    releasedPointers  = [];

    setPointerCapture(pointerId) {
        if (!Number.isInteger(pointerId)
            || pointerId < KEYBOARD_CONTROLS_TEST_DOM.MIN_POINTER_ID) {
            throw new RangeError('Invalid pointer id.');
        }

        this.#capturedPointers.add(pointerId);
    }

    hasPointerCapture(pointerId) {
        return this.#capturedPointers.has(pointerId);
    }

    releasePointerCapture(pointerId) {
        if (!this.hasPointerCapture(pointerId)) {
            throw new RangeError('Pointer was not captured.');
        }

        this.releasedPointers.push(pointerId);
        this.losePointerCapture(pointerId);
    }

    losePointerCapture(pointerId) {
        this.#capturedPointers.delete(pointerId);
        this.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.LOST_POINTER_CAPTURE, { pointerId });
    }
}

export function withControlsEnvironment(callback) {
    const previousWindow      = globalThis.window;
    const previousHTMLElement = globalThis.HTMLElement;
    const window              = new FakeControlsEventTarget();
    globalThis.window         = window;
    globalThis.HTMLElement    = FakeControlsElement;

    try {
        return callback({
            window,
            HTMLElement   : FakeControlsElement,
            createElement : () => new FakeControlsElement()
        });
    } finally {
        if (previousWindow === undefined) {
            delete globalThis.window;
        } else {
            globalThis.window = previousWindow;
        }

        if (previousHTMLElement === undefined) {
            delete globalThis.HTMLElement;
        } else {
            globalThis.HTMLElement = previousHTMLElement;
        }
    }
}
