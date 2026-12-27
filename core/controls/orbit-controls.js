import * as OrbitControlsConstants   from '../constants/orbit-controls.js';
import * as ControlsConstants        from '../constants/controls.js';
import { ECMASCRIPT_TYPEOF_RESULTS } from '../constants/ecmascript-types.js';
import { MATH_COMMON_VALUES }        from '../constants/math.js';
import { Camera }                    from '../scene/camera.js';
import { Vector3 }                   from '../math/vector3.js';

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
     * Changing the returned vector via `.target.x = ...` will automatically mark controls as dirty.
     *
     * @type {Vector3}
     * @private
     */
    #target;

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
     * @param {Object}      [options]                      - Orbit options (plain object).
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

        if (minPolarRadians > maxPolarRadians) {
            throw new RangeError(errors.POLAR_RANGE);
        }

        if (typeof rotationSpeed !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || rotationSpeed <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.ROTATION_SPEED);
        }

        if (typeof zoomSpeed !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER || zoomSpeed <= MATH_COMMON_VALUES.ZERO) {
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
        this.#target          = new Vector3(targetX, targetY, targetZ, () => this.#markDirty());
        this.#distance        = OrbitControls.#clamp(distance, minDistance, maxDistance);
        this.#polarRadians    = OrbitControls.#clamp(polarRadians, minPolarRadians, maxPolarRadians);

        const events                    = OrbitControlsConstants.ORBIT_CONTROLS_EVENTS;
        const wheelOptions              = OrbitControlsConstants.ORBIT_CONTROLS_WHEEL_OPTIONS;
        this.#element.style.touchAction = ControlsConstants.CONTROLS_DOM.TOUCH_ACTION_NONE;

        this.#onPointerDown = (event) => this.#handlePointerDown(event);
        this.#onPointerMove = (event) => this.#handlePointerMove(event);
        this.#onPointerEnd  = (event) => this.#handlePointerEnd(event);
        this.#onWheel       = (event) => this.#handleWheel(event);
        this.#onContextMenu = (event) => event.preventDefault();
        this.#onWindowBlur  = ()      => this.#releasePointerCapture();

        window.addEventListener(events.POINTER_MOVE                , this.#onPointerMove);
        window.addEventListener(events.POINTER_UP                  , this.#onPointerEnd);
        window.addEventListener(events.POINTER_CANCEL              , this.#onPointerEnd);
        window.addEventListener(events.WINDOW_BLUR                 , this.#onWindowBlur);
        this.#element.addEventListener(events.POINTER_DOWN         , this.#onPointerDown);
        this.#element.addEventListener(events.LOST_POINTER_CAPTURE , this.#onPointerEnd);
        this.#element.addEventListener(events.WHEEL                , this.#onWheel, wheelOptions);
        this.#element.addEventListener(events.CONTEXT_MENU         , this.#onContextMenu);
    }

    /**
     * Orbit target (the point camera looks at).
     *
     * @returns {Vector3} - Mutable target vector (changes mark controls as dirty).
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
     */
    setTarget(x, y, z) {
        if (typeof x !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof y !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof z !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(OrbitControlsConstants.ORBIT_CONTROLS_ERRORS.SET_TARGET_TYPE);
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
     */
    update() {
        if (this.#isDirty !== true) {
            return;
        }

        const target   = this.#target;
        const distance = this.#distance;
        const azimuth  = this.#azimuthRadians;
        const polar    = this.#polarRadians;

        const cosPolar   = Math.cos(polar);
        const sinPolar   = Math.sin(polar);
        const sinAzimuth = Math.sin(azimuth);
        const cosAzimuth = Math.cos(azimuth);

        const cameraX = target.x + (sinAzimuth * cosPolar * distance);
        const cameraY = target.y - (sinPolar * distance);
        const cameraZ = target.z + (cosAzimuth * cosPolar * distance);
        const camera  = this.#camera;
        camera.position.set(cameraX, cameraY, cameraZ);
        camera.rotation.set(polar, azimuth, OrbitControlsConstants.ORBIT_CONTROLS_DEFAULTS.CAMERA_ROLL_RADIANS);

        this.#isDirty = false;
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
        const events       = OrbitControlsConstants.ORBIT_CONTROLS_EVENTS;
        const wheelOptions = OrbitControlsConstants.ORBIT_CONTROLS_WHEEL_OPTIONS;

        window.removeEventListener(events.POINTER_MOVE                , this.#onPointerMove);
        window.removeEventListener(events.POINTER_UP                  , this.#onPointerEnd);
        window.removeEventListener(events.POINTER_CANCEL              , this.#onPointerEnd);
        window.removeEventListener(events.WINDOW_BLUR                 , this.#onWindowBlur);

        this.#element.removeEventListener(events.POINTER_DOWN         , this.#onPointerDown);
        this.#element.removeEventListener(events.LOST_POINTER_CAPTURE , this.#onPointerEnd);
        this.#element.removeEventListener(events.WHEEL                , this.#onWheel, wheelOptions);
        this.#element.removeEventListener(events.CONTEXT_MENU         , this.#onContextMenu);

        this.#releasePointerCapture();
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

        const deltaX = event.clientX - this.#previousPointerX;
        const deltaY = event.clientY - this.#previousPointerY;
        this.#previousPointerX = event.clientX;
        this.#previousPointerY = event.clientY;

        const rotationStep    = ControlsConstants.CONTROLS_POINTER.ROTATION_RADIANS_PER_PIXEL * this.#rotationSpeed;
        this.#azimuthRadians -= deltaX * rotationStep;
        this.#polarRadians   -= deltaY * rotationStep;
        this.#polarRadians    = OrbitControls.#clamp(
            this.#polarRadians,
            this.#minPolarRadians,
            this.#maxPolarRadians
        );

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

        if (typeof delta !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            return;
        }

        const multiplier    = OrbitControlsConstants.ORBIT_CONTROLS_VALUES.WHEEL_DISTANCE_MULTIPLIER;
        const distanceDelta = delta * this.#zoomSpeed * multiplier;
        const nextDistance  = this.#distance + distanceDelta;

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
