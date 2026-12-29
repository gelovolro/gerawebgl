import * as FirstPersonControlsConstants from '../constants/first-person-controls.js';
import * as KeyboardControlsConstants    from '../constants/keyboard-controls.js';
import { KEYBOARD_CONTROLS_SYMBOLS }     from '../constants/keyboard-controls-symbols.js';
import { ECMASCRIPT_TYPEOF_RESULTS }     from '../constants/ecmascript-types.js';
import { MATH_COMMON_VALUES }            from '../constants/math.js';
import { FirstPersonCamera }             from '../scene/first-person-camera.js';
import { KeyboardControls }              from './keyboard-controls.js';

/**
 * Options used by {@link FirstPersonControls}.
 *
 * @typedef {Object} FirstPersonControlsOptions
 * @property {number} [eyeHeight = 1.6]         - Eye height above the target. Must be finite and greater than zero.
 * @property {number} [polarRadians = 0]        - Initial pitch in radians.
 * @property {number} [minPolarRadians = -1.35] - Minimum pitch in radians.
 * @property {number} [maxPolarRadians = 1.35]  - Maximum pitch in radians.
 */

/**
 * First-person camera controller with mouse look and keyboard movement.
 */
export class FirstPersonControls extends KeyboardControls {

    /**
     * Eye height above the target.
     *
     * @type {number}
     * @private
     */
    #eyeHeight;

    /**
     * Creates controls for the first-person view.
     *
     * @param {FirstPersonCamera} camera                                       - Controlled first-person camera.
     * @param {Object3D} target                                                - Target object, that the camera follows.
     * @param {HTMLElement} element                                            - DOM element, that receives pointer input.
     * @param {(KeyboardControlsOptions|FirstPersonControlsOptions)} [options] - Optional controls configuration.
     * @throws {TypeError}                                                     - For invalid inputs or option types.
     * @throws {RangeError}                                                    - For invalid option ranges.
     */
    constructor(camera, target, element, options = {}) {
        const defaults = FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_DEFAULTS;
        const names    = FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_NAMES;
        const errors   = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
        const config   = {
            cameraConstructor : FirstPersonCamera,
            controlsName      : names.CONTROLS,
            bobbingMode       : FirstPersonCamera.Modes.BOBBING
        };

        KeyboardControls.assertPersonArguments(camera, target, element, options, config, names.CAMERA);

        const {
            eyeHeight       = defaults.EYE_HEIGHT,
            polarRadians    = defaults.POLAR_RADIANS,
            minPolarRadians = defaults.MIN_POLAR_RADIANS,
            maxPolarRadians = defaults.MAX_POLAR_RADIANS
        } = options;

        if (typeof eyeHeight !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.NUMBER(names.CONTROLS, names.EYE_HEIGHT));
        }

        if (typeof polarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            throw new TypeError(errors.NUMBER(names.CONTROLS, names.POLAR_RADIANS));
        }

        if (typeof minPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER ||
            typeof maxPolarRadians !== ECMASCRIPT_TYPEOF_RESULTS.NUMBER) {
            const message = errors.NUMBER_PAIR(names.CONTROLS, names.MIN_POLAR_RADIANS, names.MAX_POLAR_RADIANS);
            throw new TypeError(message);
        }

        if (!Number.isFinite(eyeHeight) || eyeHeight <= MATH_COMMON_VALUES.ZERO) {
            throw new RangeError(errors.POSITIVE(names.CONTROLS, names.EYE_HEIGHT));
        }

        if (minPolarRadians > maxPolarRadians) {
            throw new RangeError(errors.POLAR_RANGE(names.CONTROLS));
        }

        const fields = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_DEFAULTS;
        const keyboardOptions = { polarRadians, minPolarRadians, maxPolarRadians };

        for (const field of Object.keys(options)) {
            if (Object.hasOwn(fields, field) && !Object.hasOwn(keyboardOptions, field)) {
                keyboardOptions[field] = options[field];
            }
        }

        super(camera, target, element, keyboardOptions, config);

        this.#eyeHeight = eyeHeight;
    }

    /**
     * Validation rules for direct calls on person controls.
     *
     * @returns {KeyboardControlsFrameValidation} - Shared contexts and yaw check.
     * @protected
     */
    static get [KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION]() {
        return FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_FRAME_VALIDATION;
    }

    /**
     * Faces the camera yaw even when the target is standing still.
     *
     * @param {Object3D} target       - Controlled target.
     * @param {MovementData} movement - Unused in the first-person view.
     * @param {number} azimuthRadians - Current yaw angle in radians.
     * @protected
     * @override
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement, azimuthRadians) {
        void movement;
        target.rotation.y = azimuthRadians;
    }

    /**
     * Places the camera at eye level with the current vertical bobbing offset.
     *
     * @param {CameraState} cameraState  - Validated angles and bobbing offsets.
     * @param {FirstPersonCamera} camera - Controlled camera.
     * @param {Object3D} target          - Controlled target.
     * @protected
     * @override
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target) {
        const targetPosition = target.position;

        camera.position.set(
            targetPosition.x,
            targetPosition.y + this.#eyeHeight + cameraState.bobbingOffset,
            targetPosition.z
        );
    }
}
