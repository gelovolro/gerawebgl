import * as ThirdPersonControlsConstants from '../constants/third-person-controls.js';
import * as KeyboardControlsConstants    from '../constants/keyboard-controls.js';
import { KEYBOARD_CONTROLS_SYMBOLS }     from '../constants/keyboard-controls-symbols.js';
import { ECMASCRIPT_TYPEOF_RESULTS }     from '../constants/ecmascript-types.js';
import { MATH_COMMON_VALUES }            from '../constants/math.js';
import { ThirdPersonCamera }             from '../scene/third-person-camera.js';
import { KeyboardControls }              from './keyboard-controls.js';

/**
 * Options used by {@link ThirdPersonControls}.
 *
 * @typedef {Object} ThirdPersonControlsOptions
 * @property {number} [distance = 6.0]     - Camera follow distance. Must be finite and greater than zero.
 * @property {number} [targetHeight = 1.4] - Look-at height offset from the target. Must be finite.
 */

/**
 * Third-person camera controller with mouse orbit rotation and keyboard movement.
 */
export class ThirdPersonControls extends KeyboardControls {

    /**
     * Camera follow distance.
     *
     * @type {number}
     * @private
     */
    #distance;

    /**
     * Look-at height offset from the target.
     *
     * @type {number}
     * @private
     */
    #targetHeight;

    /**
     * Creates controls for the third-person view.
     *
     * @param {ThirdPersonCamera} camera                                       - Controlled third-person camera.
     * @param {Object3D} target                                                - Target object, that the camera follows.
     * @param {HTMLElement} element                                            - DOM element, that receives pointer input.
     * @param {(KeyboardControlsOptions|ThirdPersonControlsOptions)} [options] - Optional controls configuration.
     * @throws {TypeError}                                                     - For invalid inputs or option types.
     * @throws {RangeError}                                                    - For invalid option ranges.
     */
    constructor(camera, target, element, options = {}) {
        const defaults = ThirdPersonControlsConstants.THIRD_PERSON_CONTROLS_DEFAULTS;
        const names    = ThirdPersonControlsConstants.THIRD_PERSON_CONTROLS_NAMES;
        const errors   = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
        const config   = {
            cameraConstructor : ThirdPersonCamera,
            controlsName      : names.CONTROLS,
            bobbingMode       : ThirdPersonCamera.Modes.BOBBING
        };

        KeyboardControls.assertPersonArguments(camera, target, element, options, config, names.CAMERA);

        const {
            distance     = defaults.DISTANCE,
            targetHeight = defaults.TARGET_HEIGHT
        } = options;

        if (typeof distance !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.NUMBER(names.CONTROLS, names.DISTANCE));
        }

        if (typeof targetHeight !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.NUMBER(names.CONTROLS, names.TARGET_HEIGHT));
        }

        if (!Number.isFinite(distance) || distance <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.POSITIVE(names.CONTROLS, names.DISTANCE));
        }

        if (!Number.isFinite(targetHeight)) {
            throw new RangeError(errors.FINITE(names.CONTROLS, names.TARGET_HEIGHT));
        }

        super(camera, target, element, options, config);
        this.#distance     = distance;
        this.#targetHeight = targetHeight;
    }

    /**
     * Validation rules for direct calls on person controls.
     *
     * @returns {KeyboardControlsFrameValidation} - Shared contexts and yaw check.
     * @protected
     */
    static get [KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION]() {
        return ThirdPersonControlsConstants.THIRD_PERSON_CONTROLS_FRAME_VALIDATION;
    }

    /**
     * Faces the direction of travel while preserving the previous yaw at rest.
     *
     * @param {Object3D} target       - Controlled target.
     * @param {MovementData} movement - Validated movement data.
     * @protected
     * @override
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement) {
        const { moveX, moveZ, isMoving } = movement;

        if (isMoving && (moveX !== MATH_COMMON_VALUES.ZERO || moveZ !== MATH_COMMON_VALUES.ZERO)) {
            target.rotation.y = Math.atan2(moveX, moveZ);
        }
    }

    /**
     * Orbits the camera around the target at the configured height and distance.
     *
     * @param {CameraState} cameraState  - Validated angles and bobbing offsets.
     * @param {ThirdPersonCamera} camera - Controlled camera.
     * @param {Object3D} target          - Controlled target.
     * @protected
     * @override
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target) {
        const targetPosition = target.position;
        const targetX        = targetPosition.x;
        const targetY        = targetPosition.y + this.#targetHeight;
        const targetZ        = targetPosition.z;

        const cosPolar   = Math.cos(cameraState.polarRadians);
        const sinPolar   = Math.sin(cameraState.polarRadians);
        const sinAzimuth = Math.sin(cameraState.azimuthRadians);
        const cosAzimuth = Math.cos(cameraState.azimuthRadians);

        const cameraX = targetX + (sinAzimuth * cosPolar * this.#distance);
        const cameraY = targetY - (sinPolar * this.#distance) + cameraState.bobbingOffset;
        const cameraZ = targetZ + (cosAzimuth * cosPolar * this.#distance);
        camera.position.set(cameraX, cameraY, cameraZ);
    }
}
