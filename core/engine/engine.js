import { WebGLContext }          from '../webgl-context.js';
import { Renderer }              from '../render/renderer.js';
import { Scene }                 from '../scene/scene.js';
import { Camera }                from '../scene/camera.js';
import { PerspectiveCamera }     from '../scene/perspective-camera.js';
import { Mesh }                  from '../scene/mesh.js';
import { BoxGeometry }           from '../geometry/box-geometry.js';
import { Material }              from '../material/material.js';
import { VertexColorMaterial }   from '../material/vertex-color-material.js';
import * as EngineConstants      from '../constants/engine.js';
import { WEBGL_CONTEXT_EVENTS }  from '../constants/webgl-context.js';
import { WebGLContextLostError } from '../webgl-context-state.js';

/**
 * Options used by the `Engine` constructor and `Engine.create`.
 *
 * @typedef {Object} EngineOptions
 * @property {number}  [fieldOfViewRadians = Math.PI / 4] - Vertical field of view in radians.
 * @property {number}  [near = 0.1]                       - Near clipping plane.
 * @property {number}  [far  = 100.0]                     - Far clipping plane.
 * @property {number}  [initialCameraZ = 5.0]             - Initial camera position on the Z-axis. Must be finite.
 * @property {boolean} [fitToWindow    = false]           - When true, the engine will render using `window.innerWidth/innerHeight` as the canvas size source.
 */

/**
 * Per-frame callback invoked by `Engine.start`.
 *
 * @callback EngineFrameCallback
 * @param {number} deltaTimeSeconds - Time passed since previous frame, in seconds.
 * @param {number} timeSeconds      - Elapsed animation time in seconds, excluding context loss.
 * @param {Engine} engine           - Current engine instance.
 */

/**
 * Options used by `Engine.createBoxMesh`.
 *
 * Ownership rule: if `material` is provided by the user, created `Mesh` must NOT own it.
 *
 * @typedef {Object} CreateBoxMeshOptions
 * @property {number}   [size = 1.0] - Edge length of the box.
 * @property {Material} [material]   - Optional material instance (shared).
 */

/**
 * High-level wrapper that creates and connects common rendering building blocks.
 *
 * Engine owns the WebGL context wrapper, renderer, scene and default camera.
 * It also provides a small render loop based on `requestAnimationFrame`.
 */
export class Engine {

    /**
     * WebGL context wrapper used by the engine.
     *
     * @type {WebGLContext}
     * @private
     */
    #contextWrapper;

    /**
     * Renderer instance used to draw the scene.
     *
     * @type {Renderer}
     * @private
     */
    #renderer;

    /**
     * Root scene node used by the engine.
     *
     * @type {Scene}
     * @private
     */
    #scene;

    /**
     * Active camera used by the engine renderer.
     *
     * @type {Camera}
     * @private
     */
    #camera;

    /**
     * When true, the engine uses the browser window size as the render target size source.
     * This is passed to the renderer via resize options on each frame.
     *
     * @type {boolean}
     * @private
     */
    #fitToWindow;

    /**
     * Records the request to run, including time spent waiting for context restoration.
     *
     * @type {boolean}
     * @private
     */
    #started = false;

    /**
     * Identifies the current animation loop. Pausing invalidates even a queued callback.
     *
     * @type {FrameRequestCallback | null}
     * @private
     */
    #activeLoop = null;

    /**
     * Suspend scheduling without discarding the callback or elapsed animation time.
     *
     * @private
     */
    #pause = () => {
        if (this.#activeLoop) {
            window.cancelAnimationFrame(this.#requestAnimationFrameId);

            this.#requestAnimationFrameId = EngineConstants.ENGINE_STATE_RESET.ANIMATION_FRAME_ID;
            this.#activeLoop              = null;
            this.#lastTimeSeconds         = null;
        }
    };

    /**
     * Schedule a fresh loop only after the shared context has restored its defaults.
     *
     * @private
     */
    #resume = () => {
        if (this.#activeLoop || !this.#contextWrapper.canRender) {
            return;
        }

        const loop = (timestampMilliseconds) => this.#renderFrame(timestampMilliseconds, loop);

        this.#activeLoop              = loop;
        this.#requestAnimationFrameId = window.requestAnimationFrame(loop);
    };

    /**
     * Stores the active `requestAnimationFrame` id.
     * A reset value (usually `0`) indicates, that no frame is currently scheduled.
     *
     * @type {number}
     * @private
     */
    #requestAnimationFrameId = EngineConstants.ENGINE_STATE_RESET.ANIMATION_FRAME_ID;

    /**
     * Previous frame timestamp in seconds, or null before the first frame of a run or resume.
     *
     * @type {number | null}
     * @private
     */
    #lastTimeSeconds = null;

    /**
     * Animation time accumulated only between consecutive active frames.
     *
     * @type {number}
     * @private
     */
    #elapsedSeconds = EngineConstants.ENGINE_STATE_RESET.TIME_SECONDS;

    /**
     * Optional per-frame callback invoked by `Engine.start(callback)`.
     *
     * @type {EngineFrameCallback | null}
     * @private
     */
    #frameCallback = null;

    /**
     * Cached resize options object passed to the renderer.
     * Reused between frames to avoid unnecessary allocations.
     *
     * @type {{ fitToWindow: boolean }}
     * @private
     */
    #resizeOptions = { fitToWindow: EngineConstants.ENGINE_CANVAS_DEFAULTS.FIT_TO_WINDOW };

    /**
     * @param {HTMLCanvasElement} canvas - Canvas used for rendering.
     * @param {EngineOptions} [options]  - Engine options.
     */
    constructor(canvas, options = {}) {
        if (!(canvas instanceof HTMLCanvasElement)) {
            throw new TypeError('Engine expects an HTMLCanvasElement.');
        }

        if (options === null || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError('Engine expects an options object (plain object).');
        }

        const {
            fieldOfViewRadians = EngineConstants.ENGINE_CAMERA_DEFAULTS.FIELD_OF_VIEW_RADIANS,
            near               = EngineConstants.ENGINE_CAMERA_DEFAULTS.NEAR_CLIPPING_PLANE,
            far                = EngineConstants.ENGINE_CAMERA_DEFAULTS.FAR_CLIPPING_PLANE,
            initialCameraZ     = EngineConstants.ENGINE_CAMERA_DEFAULTS.INITIAL_CAMERA_Z,
            fitToWindow        = EngineConstants.ENGINE_CANVAS_DEFAULTS.FIT_TO_WINDOW
        } = options;

        if (typeof fieldOfViewRadians !== 'number' || fieldOfViewRadians <= EngineConstants.ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE) {
            throw new RangeError('Engine option `fieldOfViewRadians` must be a positive number.');
        }

        if (typeof near   !== 'number'
            || typeof far !== 'number'
            || near <= EngineConstants.ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE
            || far  <= EngineConstants.ENGINE_VALIDATION_LIMITS.MIN_NUMBER_EXCLUSIVE
            || near >= far) {
            throw new RangeError('Engine options `near` and `far` must be positive numbers and near < far.');
        }

        if (!Number.isFinite(initialCameraZ)) {
            throw new TypeError('Engine option `initialCameraZ` must be a number.');
        }

        if (typeof fitToWindow !== 'boolean') {
            throw new TypeError('Engine option `fitToWindow` must be a boolean.');
        }

        this.#fitToWindow       = fitToWindow;
        this.#contextWrapper    = new WebGLContext(canvas);
        this.#renderer          = new Renderer(this.#contextWrapper);
        this.#scene             = new Scene();
        this.#camera            = new PerspectiveCamera(fieldOfViewRadians, EngineConstants.ENGINE_CAMERA_DEFAULTS.INITIAL_CAMERA_ASPECT_RATIO, near, far); // default camera type
        this.#camera.position.z = initialCameraZ;
    }

    /**
     * Creates an engine for the supplied canvas. Also available as `GeraWebGL.createEngine`.
     *
     * @param {HTMLCanvasElement} canvas - Canvas used for rendering.
     * @param {EngineOptions} [options]  - Engine options.
     * @returns {Engine}                 - A new engine instance.
     */
    static create(canvas, options) {
        return new Engine(canvas, options);
    }

    /** @returns {WebGLContext} */
    get context() {
        return this.#contextWrapper;
    }

    /** @returns {WebGL2RenderingContext} */
    get webglRenderingContext() {
        return this.#contextWrapper.context;
    }

    /** @returns {Renderer} */
    get renderer() {
        return this.#renderer;
    }

    /** @returns {Scene} */
    get scene() {
        return this.#scene;
    }

    /** @returns {Camera} */
    get camera() {
        return this.#camera;
    }

    /**
     * Creates a box mesh using: `BoxGeometry` + `VertexColorMaterial` by default.
     *
     * Ownership rules: geometry is created internally => mesh owns geometry.
     * Material: if not provided then Mesh owns created `VertexColorMaterial`,
     * if provided then Mesh does NOT own the material (shared user resource).
     *
     * @param {CreateBoxMeshOptions} [options] - Box mesh options.
     * @returns {Mesh}
     */
    createBoxMesh(options = {}) {
        if (options === null || typeof options !== 'object' || Array.isArray(options)) {
            throw new TypeError('`Engine.createBoxMesh` expects an options object (plain object).');
        }

        const { size = EngineConstants.ENGINE_HELPER_DEFAULTS.BOX_SIZE, material } = options;

        if (typeof size !== 'number' || size <= EngineConstants.ENGINE_VALIDATION_LIMITS.MIN_BOX_SIZE_EXCLUSIVE) {
            throw new RangeError('`Engine.createBoxMesh` option `size` must be a positive number.');
        }

        if (material !== undefined && !(material instanceof Material)) {
            throw new TypeError('`Engine.createBoxMesh` option `material` must be a `Material` instance.');
        }

        const geometry           = new BoxGeometry(this.webglRenderingContext, {size});
        const isUserMaterial     = material !== undefined;
        const usedMaterial       = isUserMaterial ? material : new VertexColorMaterial(this.webglRenderingContext);
        const meshOwnershipFlags = { ownsGeometry: true, ownsMaterial: !isUserMaterial };
        return new Mesh(geometry, usedMaterial, meshOwnershipFlags);
    }

    /**
     * Renders a single frame.
     */
    render() {
        this.#resizeOptions.fitToWindow = this.#fitToWindow;
        this.#renderer.render(this.#scene, this.#camera, this.#resizeOptions);
    }

    /**
     * Starts the `requestAnimationFrame` loop.
     * Context loss pauses the loop. A start during loss waits for restoration.
     *
     * The first resumed frame has zero delta and retains the previous animation time.
     * Repeated starts are ignored until stop, including while paused.
     * Restarting inside the frame callback skips the old frame and resets timing for the new loop.
     *
     * @param {EngineFrameCallback} [frameCallback] - Optional per-frame callback.
     */
    start(frameCallback) {
        if (frameCallback !== undefined && typeof frameCallback !== 'function') {
            throw new TypeError('Engine.start expects a function callback or undefined.');
        }

        if (this.#started) {
            return;
        }

        const canvas = this.webglRenderingContext.canvas;

        this.#started        = true;
        this.#frameCallback  = frameCallback || null;
        this.#elapsedSeconds = EngineConstants.ENGINE_STATE_RESET.TIME_SECONDS;

        canvas.addEventListener(WEBGL_CONTEXT_EVENTS.LOST, this.#pause);
        canvas.addEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, this.#resume);
        this.#resume();
    }

    /**
     * Stops the loop and cancels any pending automatic resume.
     */
    stop() {
        if (!this.#started) {
            return;
        }

        const canvas = this.webglRenderingContext.canvas;
        canvas.removeEventListener(WEBGL_CONTEXT_EVENTS.LOST, this.#pause);
        canvas.removeEventListener(WEBGL_CONTEXT_EVENTS.RESTORED, this.#resume);
        this.#pause();

        this.#started       = false;
        this.#frameCallback = null;
    }

    /**
     * Sets the active camera used by the engine renderer.
     *
     * @param {Camera} camera - New active camera instance.
     */
    setCamera(camera) {
        if (!(camera instanceof Camera)) {
            throw new TypeError('`Engine.setCamera` expects a `Camera` instance (including the derived types).');
        }

        this.#camera = camera;
    }

    /**
     * A native loss may precede the canvas event or occur inside the frame callback.
     *
     * @param {FrameRequestCallback} loop - Callback that owns this frame.
     * @returns {boolean}                 - Whether this frame may continue.
     * @private
     */
    #canRunFrame(loop) {
        if (this.#activeLoop !== loop) {
            return false;
        }

        if (!this.#contextWrapper.canRender) {
            this.#pause();
            return false;
        }

        return true;
    }

    /**
     * @param {number} timestampMilliseconds - `requestAnimationFrame` timestamp in milliseconds.
     * @param {FrameRequestCallback} loop    - Callback that scheduled this frame.
     * @private
     */
    #renderFrame(timestampMilliseconds, loop) {
        if (!this.#canRunFrame(loop)) {
            return;
        }

        const timeSeconds      = timestampMilliseconds * EngineConstants.ENGINE_TIME.MILLISECONDS_TO_SECONDS;
        const deltaTimeSeconds = timeSeconds - (this.#lastTimeSeconds ?? timeSeconds);

        this.#lastTimeSeconds = timeSeconds;
        this.#elapsedSeconds += deltaTimeSeconds;

        try {
            if (this.#frameCallback) {
                this.#frameCallback(deltaTimeSeconds, this.#elapsedSeconds, this);
            }

            if (this.#canRunFrame(loop)) {
                this.render();
            }
        } catch (error) {
            // A callback can encounter native loss before the canvas event arrives
            if (error instanceof WebGLContextLostError && !this.#contextWrapper.canRender) {
                this.#pause();
                return;
            }

            // A failed rebuild must not retry indefinitely or stop a replacement loop
            if (this.#activeLoop === loop) {
                this.stop();
            }

            throw error;
        }

        if (this.#canRunFrame(loop)) {
            this.#requestAnimationFrameId = window.requestAnimationFrame(loop);
        }
    }
}
