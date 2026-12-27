import * as OrbitControlsConstants   from '../constants/orbit-controls.js';
import * as ControlsConstants        from '../constants/controls.js';
import { ECMASCRIPT_TYPEOF_RESULTS } from '../constants/ecmascript-types.js';
import { MATH_COMMON_VALUES }        from '../constants/math.js';
import { Camera }                    from '../scene/camera.js';
import { Vector3 }                   from '../math/vector3.js';
import { TouchActionClaims }         from './touch-action-claims.js';

/**
 * Orbit controller, that rotates a camera around a target point.
 *
 * Controls:
 * - Mouse left drag: orbit (yaw/pitch).
 * - Mouse wheel: zoom (distance).
 *
 * Notes:
 * - This class modifies camera local `position` and `rotation`.
 * - View matrix is still computed by the camera (inverse of its TRS transform).
 */
export class OrbitControls {

    /**
     * Controlled camera instance.
     *
     * @type {Camera}
     * @private
     */
    #camera;

    /**
     * DOM element that receives pointer/wheel input (usually the canvas).
     *
     * @type {HTMLElement}
     * @private
     */
    #element;

    /**
     * Orbit target (point in world space that the camera looks at).
     *
     * Direct changes are detected during update independently of the vector callback.
     *
     * @type {Vector3}
     * @private
     */
    #target;

    /**
     * Target X component used by the last successful camera update.
     *
     * @type {number}
     * @private
     */
    #lastTargetX = MATH_COMMON_VALUES.ZERO;

    /**
     * Target Y component used by the last successful camera update.
     *
     * @type {number}
     * @private
     */
    #lastTargetY = MATH_COMMON_VALUES.ZERO;

    /**
     * Target Z component used by the last successful camera update.
     *
     * @type {number}
     * @private
     */
    #lastTargetZ = MATH_COMMON_VALUES.ZERO;

    /**
     * Orbit distance from the target.
     *
     * @type {number}
     * @private
     */
    #distance;

    /**
     * Minimum orbit distance.
     *
     * @type {number}
     * @private
     */
    #minDistance;

    /**
     * Maximum orbit distance.
     *
     * @type {number}
     * @private
     */
    #maxDistance;

    /**
     * Azimuth angle (yaw) in radians.
     *
     * @type {number}
     * @private
     */
    #azimuthRadians;

    /**
     * Polar angle (pitch) in radians.
     *
     * @type {number}
     * @private
     */
    #polarRadians;

    /**
     * Minimum allowed polar angle (pitch) in radians.
     *
     * @type {number}
     * @private
     */
    #minPolarRadians;

    /**
     * Maximum allowed polar angle (pitch) in radians.
     *
     * @type {number}
     * @private
     */
    #maxPolarRadians;

    /**
     * Rotation speed multiplier.
     *
     * @type {number}
     * @private
     */
    #rotationSpeed;

    /**
     * Zoom speed multiplier.
     *
     * @type {number}
     * @private
     */
    #zoomSpeed;

    /**
     * Flag controlling whether rotation input is enabled.
     *
     * @type {boolean}
     * @private
     */
    #rotationEnabled = OrbitControlsConstants.ORBIT_CONTROLS_DEFAULTS.ROTATION_ENABLED;

    /**
     * True when controls need to recompute camera transform.
     *
     * @type {boolean}
     * @private
     */
    #isDirty = true;

    /**
     * Prevents repeated disposal from releasing another controller's claim.
     *
     * @type {boolean}
     * @private
     */
    #isDisposed = false;

    /**
     * Captured pointer id used during dragging.
     *
     * @type {number}
     * @private
     */
    #capturedPointerId = ControlsConstants.CONTROLS_POINTER.POINTER_ID_RESET;

    /**
     * Previous pointer X position in client pixels.
     *
     * @type {number}
     * @private
     */
    #previousPointerX = MATH_COMMON_VALUES.ZERO;

    /**
     * Previous pointer Y position in client pixels.
     *
     * @type {number}
     * @private
     */
    #previousPointerY = MATH_COMMON_VALUES.ZERO;

    /**
     * Cached pointerdown handler reference used for `removeEventListener`.
     *
     * @type {function(PointerEvent): void}
     * @private
     */
    #onPointerDown;

    /**
     * Cached pointermove handler reference used for `removeEventListener`.
     *
     * @type {function(PointerEvent): void}
     * @private
     */
    #onPointerMove;

    /**
     * Shared handler for pointer release, cancellation and loss of capture.
     *
     * @type {function(PointerEvent): void}
     * @private
     */
    #onPointerEnd;

    /**
     * Ends the current drag when the window loses focus.
     *
     * @type {function(): void}
     * @private
     */
    #onWindowBlur;

    /**
     * Cached wheel handler reference used for `removeEventListener`.
     *
     * @type {function(WheelEvent): void}
     * @private
     */
    #onWheel;

    /**
     * Cached contextmenu handler reference used for `removeEventListener`.
     *
     * @type {function(MouseEvent): void}
     * @private
     */
    #onContextMenu;

    /**
     * @param {Camera}      camera                         - Controlled camera instance.
     * @param {HTMLElement} element                        - DOM element that receives input (usually the canvas).
     * @param {Object}      [options]                      - Orbit options (plain object). All numeric options must be finite.
     * @param {number}      [options.targetX=0]            - Orbit target X component.
     * @param {number}      [options.targetY=0]            - Orbit target Y component.
     * @param {number}      [options.targetZ=0]            - Orbit target Z component.
     * @param {number}      [options.distance=6]           - Orbit distance from the target.
     * @param {number}      [options.minDistance=0.1]      - Minimum orbit distance.
     * @param {number}      [options.maxDistance=1000]     - Maximum orbit distance.
     * @param {number}      [options.azimuthRadians=0.7]   - Initial yaw angle in radians.
     * @param {number}      [options.polarRadians=-0.6]    - Initial pitch angle in radians.
     * @param {number}      [options.minPolarRadians=-1.5] - Minimum pitch angle in radians.
     * @param {number}      [options.maxPolarRadians=1.5]  - Maximum pitch angle in radians.
     * @param {number}      [options.rotationSpeed=1.0]    - Rotation speed multiplier.
     * @param {number}      [options.zoomSpeed=1.0]        - Zoom speed multiplier.
     * @throws {TypeError}  For invalid arguments or coordinate types.
     * @throws {RangeError} For non-finite numbers, invalid bounds or invalid speeds.
     */
    constructor(camera, element, options = {}) {
        const defaults = OrbitControlsConstants.ORBIT_CONTROLS_DEFAULTS;
        const errors   = OrbitControlsConstants.ORBIT_CONTROLS_ERRORS;

        if (!(camera instanceof Camera)) {
            throw new TypeError(errors.CAMERA_TYPE);
        }

        if (!(element instanceof HTMLElement)) {
            throw new TypeError(errors.ELEMENT_TYPE);
        }

        if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
            throw new TypeError(errors.OPTIONS_TYPE);
        }

        const {
            targetX         = defaults.TARGET_X,
            targetY         = defaults.TARGET_Y,
            targetZ         = defaults.TARGET_Z,
            distance        = defaults.DISTANCE,
            minDistance     = defaults.MIN_DISTANCE,
            maxDistance     = defaults.MAX_DISTANCE,
            azimuthRadians  = defaults.AZIMUTH_RADIANS,
            polarRadians    = defaults.POLAR_RADIANS,
            minPolarRadians = defaults.MIN_POLAR_RADIANS,
            maxPolarRadians = defaults.MAX_POLAR_RADIANS,
            rotationSpeed   = defaults.ROTATION_SPEED,
            zoomSpeed       = defaults.ZOOM_SPEED
        } = options;

        if (typeof targetX !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof targetY !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof targetZ !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.TARGET_TYPE);
        }

        if (typeof distance    !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof minDistance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof maxDistance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.DISTANCE_TYPE);
        }

        if (!Number.isFinite(targetX) || !Number.isFinite(targetY) || !Number.isFinite(targetZ)) {
            throw new RangeError(errors.TARGET_FINITE);
        }

        if (!Number.isFinite(distance) || !Number.isFinite(minDistance) || !Number.isFinite(maxDistance)) {
            throw new RangeError(errors.DISTANCE_FINITE);
        }

        if (distance    <= MATH_COMMON_VALUES.ZERO ||
            minDistance <= MATH_COMMON_VALUES.ZERO ||
            maxDistance <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.DISTANCE_POSITIVE);
        }

        if (minDistance > maxDistance) {
            throw new RangeError(errors.DISTANCE_RANGE);
        }

        if (typeof azimuthRadians  !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof polarRadians    !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof minPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof maxPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.ANGLE_TYPE);
        }

        if (!Number.isFinite(azimuthRadians) || !Number.isFinite(polarRadians) ||
            !Number.isFinite(minPolarRadians) || !Number.isFinite(maxPolarRadians)) {
            throw new RangeError(errors.ANGLE_FINITE);
        }

        if (minPolarRadians > maxPolarRadians) {
            throw new RangeError(errors.POLAR_RANGE);
        }

        if (!Number.isFinite(rotationSpeed) || rotationSpeed <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.ROTATION_SPEED);
        }

        if (!Number.isFinite(zoomSpeed) || zoomSpeed <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.ZOOM_SPEED);
        }

        this.#camera          = camera;
        this.#element         = element;
        this.#minDistance     = minDistance;
        this.#maxDistance     = maxDistance;
        this.#azimuthRadians  = azimuthRadians;
        this.#minPolarRadians = minPolarRadians;
        this.#maxPolarRadians = maxPolarRadians;
        this.#rotationSpeed   = rotationSpeed;
        this.#zoomSpeed       = zoomSpeed;
        this.#target          = new Vector3(targetX, targetY, targetZ);
        this.#distance        = OrbitControls.#clamp(distance, minDistance, maxDistance);
        this.#polarRadians    = OrbitControls.#clamp(polarRadians, minPolarRadians, maxPolarRadians);

        this.#onPointerDown = (event) => this.#handlePointerDown(event);
        this.#onPointerMove = (event) => this.#handlePointerMove(event);
        this.#onPointerEnd  = (event) => this.#handlePointerEnd(event);
        this.#onWheel       = (event) => this.#handleWheel(event);
        this.#onContextMenu = (event) => event.preventDefault();
        this.#onWindowBlur  = ()      => this.#releasePointerCapture();

        TouchActionClaims.acquire(element);

        try {
            this.#updateEventListeners(ControlsConstants.CONTROLS_LISTENER_METHODS.ADD);
        } catch (error) {
            this.#releaseInput();
            throw error;
        }
    }

    /**
     * Orbit target (the point camera looks at).
     *
     * @returns {Vector3} - Mutable target vector. Its change callback is available to the caller.
     */
    get target() {
        return this.#target;
    }

    /**
     * Current orbit distance.
     *
     * @returns {number} - Distance value in world units.
     */
    get distance() {
        return this.#distance;
    }

    /**
     * Sets orbit target components.
     *
     * @param {number} x - Target X component.
     * @param {number} y - Target Y component.
     * @param {number} z - Target Z component.
     * @throws {TypeError}  For non-numeric components.
     * @throws {RangeError} For non-finite components.
     */
    setTarget(x, y, z) {
        if (typeof x !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof y !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof z !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.SET_TARGET_TYPE);
        }

        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
            throw new RangeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.SET_TARGET_FINITE);
        }

        this.#target.set(x, y, z);
        this.#markDirty();
    }

    /**
     * Replaces the controlled camera.
     *
     * @param {Camera} camera - New controlled camera instance.
     */
    setCamera(camera) {
        if (!(camera instanceof Camera)) {
            throw new TypeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.SET_CAMERA_TYPE);
        }

        this.#camera = camera;
        this.#markDirty();
    }

    /**
     * Applies the current orbit state to the camera (position + rotation).
     *
     * @throws {RangeError} If the computed camera position is not finite.
     */
    update() {
        const targetX = this.#target.x;
        const targetY = this.#target.y;
        const targetZ = this.#target.z;

        if (!this.#isDirty &&
            targetX === this.#lastTargetX &&
            targetY === this.#lastTargetY &&
            targetZ === this.#lastTargetZ) {
            return;
        }

        const distance = this.#distance;
        const azimuth  = this.#azimuthRadians;
        const polar    = this.#polarRadians;

        const cosPolar   = Math.cos(polar);
        const sinPolar   = Math.sin(polar);
        const sinAzimuth = Math.sin(azimuth);
        const cosAzimuth = Math.cos(azimuth);

        const cameraX = targetX + (sinAzimuth * cosPolar * distance);
        const cameraY = targetY - (sinPolar * distance);
        const cameraZ = targetZ + (cosAzimuth * cosPolar * distance);
        const camera  = this.#camera;

        if (!Number.isFinite(cameraX) || !Number.isFinite(cameraY) || !Number.isFinite(cameraZ)) {
            throw new RangeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.POSITION_FINITE);
        }

        // Consume this frame's request before camera callbacks can schedule another update
        this.#isDirty = false;

        try {
            camera.position.set(cameraX, cameraY, cameraZ);
            camera.rotation.set(polar, azimuth, OrbitControlsConstants.ORBIT_CONTROLS_DEFAULTS.CAMERA_ROLL_RADIANS);
        } catch (error) {
            this.#markDirty();
            throw error;
        }

        this.#lastTargetX = targetX;
        this.#lastTargetY = targetY;
        this.#lastTargetZ = targetZ;
    }

    /**
     * Sets orbit distance (useful for UI sliders).
     *
     * @param {number} distance - New distance value.
     */
    setDistance(distance) {
        if (!Number.isFinite(distance)) {
            return;
        }

        this.#distance = OrbitControls.#clamp(distance, this.#minDistance, this.#maxDistance);
        this.#markDirty();
    }

    /**
     * Enables or disables the pointer-driven rotation.
     *
     * @param {boolean} enabled - Whether the rotation input is enabled.
     * @returns {void}
     * @throws {TypeError} When the enabled flag is invalid.
     */
    setRotationEnabled(enabled) {
        if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
            throw new TypeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.ROTATION_ENABLED_TYPE);
        }

        this.#rotationEnabled = enabled;

        if (!enabled) {
            this.#releasePointerCapture();
        }
    }

    /**
     * Returns the current state of the pointer-driven camera rotation input.
     *
     * @returns {boolean} - True if the rotation input is enabled, otherwise false.
     */
    isRotationEnabled() {
        return this.#rotationEnabled;
    }

    /**
     * Removes input listeners and releases any active pointer capture.
     */
    dispose() {
        if (this.#isDisposed) {
            return;
        }

        this.#isDisposed = true;
        this.#releaseInput();
    }

    /**
     * Releases input resources after disposal or incomplete registration.
     *
     * @private
     */
    #releaseInput() {
        try {
            this.#updateEventListeners(ControlsConstants.CONTROLS_LISTENER_METHODS.REMOVE);
            this.#releasePointerCapture();
        } finally {
            TouchActionClaims.release(this.#element);
        }
    }

    /**
     * Registers or removes the same handlers with the same wheel options.
     *
     * @param {string} method - EventTarget listener method.
     * @private
     */
    #updateEventListeners(method) {
        const events       = OrbitControlsConstants.ORBIT_CONTROLS_EVENTS;
        const wheelOptions = OrbitControlsConstants.ORBIT_CONTROLS_WHEEL_OPTIONS;
        const element      = this.#element;

        window[method](events.POINTER_MOVE   , this.#onPointerMove);
        window[method](events.POINTER_UP     , this.#onPointerEnd);
        window[method](events.POINTER_CANCEL , this.#onPointerEnd);
        window[method](events.WINDOW_BLUR    , this.#onWindowBlur);

        element[method](events.POINTER_DOWN         , this.#onPointerDown);
        element[method](events.LOST_POINTER_CAPTURE , this.#onPointerEnd);
        element[method](events.WHEEL                , this.#onWheel, wheelOptions);
        element[method](events.CONTEXT_MENU         , this.#onContextMenu);
    }

    /**
     * @private
     */
    #markDirty() {
        this.#isDirty = true;
    }

    /**
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerDown(event) {
        if (!this.#rotationEnabled) {
            return;
        }

        if (event.button !== ControlsConstants.CONTROLS_POINTER.ROTATE_POINTER_BUTTON) {
            return;
        }

        if (this.#capturedPointerId !== ControlsConstants.CONTROLS_POINTER.POINTER_ID_RESET) {
            return;
        }

        if (!Number.isFinite(event.pointerId) || !Number.isFinite(event.clientX) || !Number.isFinite(event.clientY)) {
            return;
        }

        this.#element.setPointerCapture(event.pointerId);
        this.#capturedPointerId = event.pointerId;
        this.#previousPointerX  = event.clientX;
        this.#previousPointerY  = event.clientY;
        event.preventDefault();
    }

    /**
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerMove(event) {
        if (!this.#rotationEnabled) {
            return;
        }

        if (event.pointerId !== this.#capturedPointerId) {
            return;
        }

        const { clientX, clientY } = event;

        if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) {
            return;
        }

        const deltaX       = clientX - this.#previousPointerX;
        const deltaY       = clientY - this.#previousPointerY;
        const rotationStep = ControlsConstants.CONTROLS_POINTER.ROTATION_RADIANS_PER_PIXEL * this.#rotationSpeed;
        const azimuth      = this.#azimuthRadians - deltaX * rotationStep;
        const polar        = this.#polarRadians   - deltaY * rotationStep;

        if (!Number.isFinite(azimuth) || !Number.isFinite(polar)) {
            return;
        }

        this.#previousPointerX = clientX;
        this.#previousPointerY = clientY;
        this.#azimuthRadians   = azimuth;
        this.#polarRadians     = OrbitControls.#clamp(polar, this.#minPolarRadians, this.#maxPolarRadians);

        this.#markDirty();
        event.preventDefault();
    }

    /**
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerEnd(event) {
        if (event.pointerId !== this.#capturedPointerId) {
            return;
        }

        this.#releasePointerCapture();

        if (event.type === OrbitControlsConstants.ORBIT_CONTROLS_EVENTS.POINTER_UP) {
            event.preventDefault();
        }
    }

    /**
     * Clears the active pointer before releasing capture to ignore nested capture loss events.
     *
     * @private
     */
    #releasePointerCapture() {
        const pointerId = this.#capturedPointerId;
        const resetId   = ControlsConstants.CONTROLS_POINTER.POINTER_ID_RESET;

        this.#capturedPointerId = resetId;

        if (pointerId !== resetId && this.#element.hasPointerCapture(pointerId)) {
            this.#element.releasePointerCapture(pointerId);
        }
    }

    /**
     * @param {WheelEvent} event - Wheel event.
     * @private
     */
    #handleWheel(event) {
        const delta = event.deltaY;

        if (!Number.isFinite(delta)) {
            return;
        }

        const multiplier    = OrbitControlsConstants.ORBIT_CONTROLS_VALUES.WHEEL_DISTANCE_MULTIPLIER;
        const distanceDelta = delta * this.#zoomSpeed * multiplier;
        const nextDistance  = this.#distance + distanceDelta;

        if (!Number.isFinite(nextDistance)) {
            return;
        }

        this.#distance = OrbitControls.#clamp(nextDistance, this.#minDistance, this.#maxDistance);
        this.#markDirty();
        event.preventDefault();
    }

    /**
     * @param {number} value - Value to clamp.
     * @param {number} min   - Inclusive lower bound.
     * @param {number} max   - Inclusive upper bound.
     * @returns {number}     - Clamped value.
     * @private
     */
    static #clamp(value, min, max) {
        if (value < min) {
            return min;
        }

        if (value > max) {
            return max;
        }

        return value;
    }
}
