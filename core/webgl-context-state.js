import { WEBGL_CONTEXT_EVENTS } from './constants/webgl-context.js';

/**
 * Tracks native context generations for wrappers and standalone GPU resources.
 * The canvas listeners never retain a list of resources.
 */
export class WebGLContextState {

    /**
     * Shared lifecycle states indexed by their native WebGL rendering contexts.
     * Weak references allow unused contexts to be garbage collected.
     *
     * @type {WeakMap<WebGL2RenderingContext, WebGLContextState>}
     * @private
     */
    static #states = new WeakMap();

    /**
     * Native WebGL rendering context whose lifecycle is tracked by this instance.
     *
     * @type {WebGL2RenderingContext}
     * @private
     */
    #context;

    /**
     * Unique identity of the current context generation.
     * Replaced after each successful restoration to invalidate stale GPU resources.
     *
     * @type {object}
     * @private
     */
    #generation = {};

    /**
     * Indicates whether the context has been lost and is awaiting restoration.
     *
     * @type {boolean}
     * @private
     */
    #lost = false;

    /**
     * Optional default state initializer installed by WebGLContext.
     *
     * @type {Function | null}
     */
    restoreDefaults = null;

    /**
     * @param {WebGL2RenderingContext} context - Native rendering context.
     * @returns {WebGLContextState}            - Shared state for the native context.
     */
    static forContext(context) {
        let state = WebGLContextState.#states.get(context);

        if (!state) {
            state = new WebGLContextState(context);
            WebGLContextState.#states.set(context, state);
        }

        return state;
    }

    /**
     * @param {WebGL2RenderingContext} context - Native rendering context.
     * @private
     */
    constructor(context) {
        this.#context = context;

        context.canvas.addEventListener(WEBGL_CONTEXT_EVENTS.LOST, (event) => {
            event.preventDefault();
            this.#lost = true;
        });

        context.canvas.addEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, () => {
            if (!this.#lost || context.isContextLost()) {
                return;
            }

            if (this.restoreDefaults) {
                this.restoreDefaults(context);
            }

            this.#generation = {};
            this.#lost       = false;
        });
    }

    /**
     * @returns {object | null} - Current generation, or null until restoration completes.
     */
    get generation() {
        return this.#lost || this.#context.isContextLost() ? null : this.#generation;
    }

    /**
     * @returns {object} - Generation available for GPU operations.
     * @throws {Error} If the context is lost.
     */
    requireGeneration() {
        const generation = this.generation;

        if (!generation) {
            throw new WebGLContextLostError();
        }

        return generation;
    }
}

/**
 * Signals an interrupted frame without swallowing unrelated material errors.
 */
export class WebGLContextLostError extends Error {
    constructor() {
        super('WebGL context is lost.');
    }
}
