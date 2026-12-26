import * as KeyboardControlsConstants from '../constants/keyboard-controls.js';
import { KEYBOARD_CONTROLS_SYMBOLS }  from '../constants/keyboard-controls-symbols.js';
import { ECMASCRIPT_TYPEOF_RESULTS }  from '../constants/ecmascript-types.js';
import { MATH_COMMON_VALUES }         from '../constants/math.js';
import { Camera }                     from '../scene/camera.js';
import { Object3D }                   from '../scene/object3d.js';

/**
 * Options used by {@link KeyboardControls}.
 *
 * @typedef {Object} KeyboardControlsOptions
 * @property {number} [groundY = 0.0]                       - Minimum target height applied during update before jumping.
 * @property {number} [azimuthRadians = 0]                  - Initial yaw angle in radians.
 * @property {number} [polarRadians = -0.35]                - Initial pitch angle in radians.
 * @property {number} [minPolarRadians = -1.25]             - Minimum pitch angle in radians.
 * @property {number} [maxPolarRadians = 0.55]              - Maximum pitch angle in radians.
 * @property {number} [rotationSpeed = 1.0]                 - Mouse rotation speed multiplier.
 * @property {number} [moveSpeed = 3.0]                     - Walking speed in world units per second.
 * @property {number} [runSpeedMultiplier = 1.8]            - Speed multiplier when running (shift).
 * @property {number} [jumpSpeed = 4.2]                     - Jump velocity.
 * @property {number} [gravity = 9.8]                       - Gravity acceleration magnitude.
 * @property {number} [bobbingAmplitudeWalk = 0.05]         - Camera bobbing height while walking.
 * @property {number} [bobbingAmplitudeRun = 0.09]          - Camera bobbing height while running.
 * @property {number} [bobbingFrequencyWalk = 9.0]          - Bobbing angular speed while walking.
 * @property {number} [bobbingFrequencyRun = 13.0]          - Bobbing angular speed while running.
 * @property {number} [bobbingPitchAmplitudeRadians = 0.02] - Camera pitch bobbing amplitude.
 */

/**
 * Per-frame movement intent derived from input.
 *
 * @typedef {Object} MovementData
 * @property {number} moveX     - Movement offset along the world X axis.
 * @property {number} moveZ     - Movement offset along the world Z axis.
 * @property {boolean} isMoving - Whether any directional movement is active.
 * @property {number} speed     - Movement distance available for the current frame.
 */

/**
 * Derived camera state computed for the current frame.
 *
 * @typedef {Object} CameraState
 * @property {number} azimuthRadians - Horizontal camera angle in radians.
 * @property {number} polarRadians   - Vertical camera angle in radians.
 * @property {number} bobbingOffset  - Camera height adjustment.
 * @property {number} bobbingPitch   - Camera pitch adjustment in radians.
 */

/**
 * Options used internally, when constructing controls for a concrete camera type.
 *
 * @typedef {Object} KeyboardControlsConstructorConfig
 * @property {Function} [cameraConstructor] - Expected camera constructor (defaults to Camera).
 * @property {string} [controlsName]        - Class name used in validation errors.
 * @property {number | null} [bobbingMode]  - Camera mode that enables bobbing, or null.
 */

/**
 * Validation rules for direct rotation and camera transform calls.
 * An omitted context preserves the default name of the corresponding static assertion.
 *
 * @typedef {Object} KeyboardControlsFrameValidation
 * @property {string} [rotationContext]       - Error context for movement during rotation.
 * @property {string} [transformContext]      - Error context for movement and camera state during positioning.
 * @property {string} [cameraName]            - Stable camera name for person controls diagnostics.
 * @property {function(*): boolean} isAzimuth - Test for the accepted yaw values.
 */

/**
 * Validated configuration resolved from constructor arguments.
 *
 * @typedef {Object} KeyboardControlsResolvedConfig
 * @property {Function} cameraConstructor - Camera constructor used for validation.
 * @property {string} controlsName        - Class name used in validation errors.
 * @property {number | null} bobbingMode  - Camera mode that enables bobbing, or null.
 */

/**
 * Jump and gravity state shared between controllers of the same target.
 *
 * @typedef {Object} KeyboardControlsMovementState
 * @property {number} verticalVelocity - Current vertical velocity of the target.
 * @property {boolean} isGrounded      - Whether the target is resting on the ground.
 * @property {number} references       - Number of controllers using this state.
 */

/**
 * Original element touch configuration and its controller reference count.
 *
 * @typedef {Object} KeyboardControlsTouchActionClaim
 * @property {string} original   - Touch-action value before the first controller was attached.
 * @property {number} references - Number of controllers attached to the element.
 */

/**
 * Cached event callbacks used for symmetric listener registration and removal.
 *
 * @typedef {Object} KeyboardControlsEventHandlers
 * @property {function(PointerEvent): void} pointerDown        - Begins camera rotation.
 * @property {function(PointerEvent): void} pointerMove        - Updates camera rotation.
 * @property {function(PointerEvent): void} pointerEnd         - Ends or cancels a pointer drag.
 * @property {function(PointerEvent): void} lostPointerCapture - Clears invalid pointer ownership.
 * @property {function(KeyboardEvent): void} keyDown           - Activates a keyboard action.
 * @property {function(KeyboardEvent): void} keyUp             - Deactivates a keyboard action.
 * @property {function(Event): void} contextMenu               - Suppresses the canvas context menu.
 * @property {function(): void} blur                           - Clears state after loss of focus.
 */

/**
 * World-space movement offsets calculated for the current frame.
 *
 * @typedef {Object} KeyboardControlsWorldMovement
 * @property {number} moveX - Horizontal offset along the world X axis.
 * @property {number} moveZ - Horizontal offset along the world Z axis.
 */

/**
 * Position and pitch offsets applied to camera bobbing.
 *
 * @typedef {Object} KeyboardControlsBobbingData
 * @property {number} bobbingOffset - Camera vertical offset.
 * @property {number} bobbingPitch  - Camera pitch offset in radians.
 */

/**
 * Shared `keyboard + pointer` controls for character cameras.
 *
 * Controllers attached to the same target share jump and gravity state.
 * Call `update` only on the active controller and configure the same `groundY`
 * for all controllers controlling that target.
 */
export class KeyboardControls {

    /**
     * Jump and gravity state shared by controllers of one target.
     *
     * @type {WeakMap<Object3D, KeyboardControlsMovementState>}
     * @private
     */
    static #sharedMovementStates = new WeakMap();

    /**
     * Original touch-action values, shared by controls attached to one element.
     *
     * @type {WeakMap<HTMLElement, KeyboardControlsTouchActionClaim>}
     * @private
     */
    static #touchActionClaims = new WeakMap();

    /**
     * Controlled camera instance.
     *
     * @type {Camera}
     * @private
     */
    #camera;

    /**
     * Scene target moved by keyboard input.
     *
     * @type {Object3D}
     * @private
     */
    #target;

    /**
     * DOM element that receives pointer input.
     *
     * @type {HTMLElement}
     * @private
     */
    #element;

    /**
     * Controls class name used in error messages.
     *
     * @type {string}
     * @private
     */
    #controlsName;

    /**
     * Expected camera constructor for instance validation.
     *
     * @type {Function}
     * @private
     */
    #cameraConstructor;

    /**
     * Camera mode that enables bobbing, or null when bobbing is unavailable.
     *
     * @type {number | null}
     * @private
     */
    #bobbingMode;

    /**
     * Error contexts and yaw validation shared by direct calls and frame updates.
     *
     * @type {KeyboardControlsFrameValidation}
     * @private
     */
    #frameValidation;

    /**
     * Immutable, validated movement and camera configuration.
     *
     * @type {KeyboardControlsOptions}
     * @private
     */
    #settings;

    /**
     * Current horizontal camera angle in radians.
     *
     * @type {number}
     * @private
     */
    #azimuthRadians;

    /**
     * Current vertical camera angle in radians.
     *
     * @type {number}
     * @private
     */
    #polarRadians;

    /**
     * Shared jump and gravity state for the controlled target.
     *
     * @type {KeyboardControlsMovementState}
     * @private
     */
    #movementState;

    /**
     * Current camera bobbing phase in radians.
     *
     * @type {number}
     * @private
     */
    #bobbingPhase = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

    /**
     * Whether each directional or jump action is pressed.
     *
     * @type {Map<string, boolean>}
     * @private
     */
    #actionStates = new Map();

    /**
     * Physical 'Shift' keys held for running, with a single fallback for key-only events.
     *
     * @type {Set<string>}
     * @private
     */
    #pressedRunKeys = new Set();

    /**
     * Identifier of the currently captured pointer, or the reset value.
     *
     * @type {number}
     * @private
     */
    #capturedPointerId = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;

    /**
     * Previous horizontal pointer position in client pixels.
     *
     * @type {number}
     * @private
     */
    #previousPointerX = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

    /**
     * Previous vertical pointer position in client pixels.
     *
     * @type {number}
     * @private
     */
    #previousPointerY = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

    /**
     * Whether the controller currently accepts input events.
     *
     * @type {boolean}
     * @private
     */
    #isEnabled = true;

    /**
     * Event callbacks retained so they can be removed using the same references.
     *
     * @type {KeyboardControlsEventHandlers}
     * @private
     */
    #eventHandlers;

    /**
     * True after the controller is permanently disposed.
     *
     * @type {boolean}
     * @private
     */
    #isDisposed = false;

    /**
     * Creates shared controls with keyboard, pointer and movement state handling.
     *
     * @param {Camera} camera                              - Controlled camera.
     * @param {Object3D} target                            - Target object, that the camera follows.
     * @param {HTMLElement} element                        - DOM element, that receives pointer input.
     * @param {KeyboardControlsOptions} [options]          - Optional controls configuration.
     * @param {KeyboardControlsConstructorConfig} [config] - Configuration for derived controls.
     */
    constructor(camera, target, element, options = {}, config = {}) {
        const { cameraConstructor, controlsName, bobbingMode } = KeyboardControls.#validateConstructorArguments(
            camera,
            target,
            element,
            options,
            config
        );

        this.#camera            = camera;
        this.#target            = target;
        this.#element           = element;
        this.#controlsName      = controlsName;
        this.#cameraConstructor = cameraConstructor;
        this.#bobbingMode       = bobbingMode;

        this.#frameValidation = new.target[KEYBOARD_CONTROLS_SYMBOLS.FRAME_VALIDATION] ?? Object.freeze({
            rotationContext  : `${controlsName}.updateTargetRotation`,
            transformContext : `${controlsName}.applyCameraTransform`,
            isAzimuth        : Number.isFinite
        });

        this.#configureOptions(options);
        this.#movementState = KeyboardControls.#acquireMovementState(target, this.#settings.groundY);
        KeyboardControls.#acquireTouchAction(element);

        this.#resetInputStates();
        this.#initializeEventHandlers();

        try {
            this.#addEventListeners();
        } catch (error) {
            this.#releaseSharedResources();
            throw error;
        }
    }

    /**
     * Updates the controlled camera and target based on input and time delta.
     *
     * @param {number} deltaSeconds - Time delta in seconds.
     */
    update(deltaSeconds) {
        this.#assertNotDisposed();

        if (!Number.isFinite(deltaSeconds)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.FINITE_DELTA(this.#controlsName));
        }

        if (deltaSeconds < KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.NON_NEGATIVE_DELTA(this.#controlsName);
            throw new RangeError(message);
        }

        const movement = this.#computeMovement(deltaSeconds);
        this.#applyMovement(movement, deltaSeconds);

        const cameraState = this.#computeCameraState(deltaSeconds, movement.isMoving);
        this.applyCameraTransform(movement, cameraState, this.#camera, this.#target);
    }

    /**
     * Enables or disables input listeners without destroying the controls.
     *
     * @param {boolean} enabled - True to enable input, false to disable.
     */
    setEnabled(enabled) {
        this.#assertNotDisposed();

        if (typeof enabled !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.ENABLED_TYPE(this.#controlsName));
        }

        if (this.#isEnabled === enabled) {
            return;
        }

        if (enabled) {
            this.#addEventListeners();
            this.#isEnabled = true;
            return;
        }

        this.#isEnabled = false;
        this.#releasePointerCapture();
        this.#removeEventListeners();
        this.#resetInputStates();
    }

    /**
     * Replaces the controlled camera.
     *
     * @param {Camera} camera - New controlled camera instance.
     */
    setCamera(camera) {
        this.#assertNotDisposed();

        if (!(camera instanceof this.#cameraConstructor)) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.SET_CAMERA_TYPE(
                this.#controlsName,
                this.#cameraConstructor.name
            );

            throw new TypeError(message);
        }

        this.#camera = camera;
    }

    /**
     * Replaces the target object.
     *
     * @param {Object3D} target - New target object.
     */
    setTarget(target) {
        this.#assertNotDisposed();

        if (!(target instanceof Object3D)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.SET_TARGET_TYPE(this.#controlsName));
        }

        if (this.#target === target) {
            return;
        }

        KeyboardControls.#releaseMovementState(this.#target);
        this.#movementState = KeyboardControls.#acquireMovementState(target, this.#settings.groundY);
        this.#target        = target;
    }

    /**
     * Disposes the controller by removing all event listeners.
     */
    dispose() {
        if (this.#isDisposed) {
            return;
        }

        this.#releasePointerCapture();
        this.#removeEventListeners();
        this.#resetInputStates();
        this.#releaseSharedResources();
        this.#isEnabled  = false;
        this.#isDisposed = true;
    }

    /**
     * Updates target rotation based on movement and orientation.
     *
     * @param {Object3D} target       - Controlled target.
     * @param {MovementData} movement - Movement data.
     * @param {number} azimuthRadians - Current yaw angle in radians.
     */
    updateTargetRotation(target, movement, azimuthRadians) {
        const errors = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;

        if (!(target instanceof Object3D)) {
            throw new TypeError(errors.TARGET_ROTATION_TYPE(this.#controlsName));
        }

        KeyboardControls.assertMovementData(movement, this.#frameValidation.rotationContext);

        if (!this.#frameValidation.isAzimuth(azimuthRadians)) {
            throw new TypeError(errors.TARGET_ROTATION_ANGLE(this.#controlsName));
        }

        this[KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION](target, movement, azimuthRadians);
    }

    /**
     * Leaves the target facing its current direction unless the view supplies a rotation (hook method pattern).
     *
     * @param {Object3D} target       - Controlled target.
     * @param {MovementData} movement - Validated movement data.
     * @param {number} azimuthRadians - Current yaw angle in radians.
     * @protected
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_TARGET_ROTATION]() { }

    /**
     * Applies camera transforms for the active camera type.
     *
     * @param {MovementData} movement   - Movement data.
     * @param {CameraState} cameraState - Derived camera state.
     * @param {Camera} camera           - Controlled camera.
     * @param {Object3D} target         - Controlled target.
     */
    applyCameraTransform(movement, cameraState, camera, target) {
        const errors  = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
        const context = this.#frameValidation.transformContext;
        KeyboardControls.assertMovementData(movement, context);
        KeyboardControls.assertCameraState(cameraState, context);

        if (!(camera instanceof this.#cameraConstructor)) {
            const cameraName = this.#frameValidation.cameraName ?? this.#cameraConstructor.name;
            const message    = errors.TRANSFORM_CAMERA_TYPE(this.#controlsName, cameraName);
            throw new TypeError(message);
        }

        if (!(target instanceof Object3D)) {
            throw new TypeError(errors.TRANSFORM_TARGET_TYPE(this.#controlsName));
        }

        this[KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION](cameraState, camera, target);

        camera.rotation.set(
            cameraState.polarRadians + cameraState.bobbingPitch,
            cameraState.azimuthRadians,
            MATH_COMMON_VALUES.ZERO
        );
    }

    /**
     * Positions the camera before its rotation is applied.
     *
     * @param {CameraState} cameraState - Validated angles and bobbing offsets.
     * @param {Camera} camera           - Controlled camera.
     * @param {Object3D} target         - Controlled target.
     * @throws {Error}                  - When the view does not implement camera positioning.
     * @abstract
     * @protected
     */
    [KEYBOARD_CONTROLS_SYMBOLS.APPLY_CAMERA_POSITION]() {
        throw new Error(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.ABSTRACT_TRANSFORM);
    }

    /**
     * Checks scene arguments before reading view-specific options.
     * The base constructor rechecks the supplied objects after any user-defined option getters have run.
     *
     * @param {Camera} camera                            - Controlled camera.
     * @param {Object3D} target                          - Controlled target.
     * @param {HTMLElement} element                      - Input element.
     * @param {KeyboardControlsOptions} options          - User configuration.
     * @param {KeyboardControlsConstructorConfig} config - Camera and controls settings.
     * @param {string} cameraName                        - Camera type used in view-specific diagnostics.
     * @throws {TypeError}                               - For invalid controller arguments.
     * @protected
     */
    static assertPersonArguments(camera, target, element, options, config, cameraName) {
        const { cameraConstructor, controlsName } = config;
        KeyboardControls.#assertOptions(options, controlsName);
        KeyboardControls.#assertSceneArguments(camera, target, element, cameraConstructor, controlsName, cameraName);
    }

    /**
     * Checks the options container before reading the configuration or any numeric fields.
     *
     * @param {KeyboardControlsOptions} options - User configuration.
     * @param {string} [controlsName]           - Person controller name for view-specific diagnostics.
     * @private
     */
    static #assertOptions(options, controlsName) {
        if (options === null || typeof options !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(options)) {
            const errors  = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
            const message = controlsName === undefined ? errors.OPTIONS_TYPE : errors.PERSON_OPTIONS_TYPE(controlsName);
            throw new TypeError(message);
        }
    }

    /**
     * Validates the controlled objects in the order used by all keyboard controllers.
     *
     * @param {Camera} camera              - Controlled camera.
     * @param {Object3D} target            - Controlled target.
     * @param {HTMLElement} element        - Input element.
     * @param {Function} cameraConstructor - Expected camera constructor.
     * @param {string} controlsName        - Error context.
     * @param {string} [cameraName]        - Camera name for the initial person controls check.
     * @private
     */
    static #assertSceneArguments(camera, target, element, cameraConstructor, controlsName, cameraName) {
        if (!(camera instanceof cameraConstructor)) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CAMERA_TYPE(
                controlsName,
                cameraName ?? cameraConstructor.name
            );

            throw new TypeError(message);
        }

        if (!(target instanceof Object3D)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.TARGET_TYPE(controlsName));
        }

        if (!(element instanceof HTMLElement)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.ELEMENT_TYPE(controlsName));
        }
    }

    /**
     * Validates constructor arguments before registering global event handlers.
     *
     * @param {Camera} camera                            - Controlled camera.
     * @param {Object3D} target                          - Target object.
     * @param {HTMLElement} element                      - Input element.
     * @param {KeyboardControlsOptions} options          - User configuration.
     * @param {KeyboardControlsConstructorConfig} config - Configuration for derived controls.
     * @returns {KeyboardControlsResolvedConfig}         - Validated camera and controls configuration.
     * @private
     */
    static #validateConstructorArguments(camera, target, element, options, config) {
        KeyboardControls.#assertOptions(options);

        const {
            cameraConstructor = Camera,
            controlsName      = KeyboardControlsConstants.KEYBOARD_CONTROLS_CONFIG.DEFAULT_NAME,
            bobbingMode       = null
        } = config;

        if (typeof cameraConstructor !== ECMASCRIPT_TYPEOF_RESULTS.FUNCTION) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CAMERA_CONSTRUCTOR_TYPE);
        }

        if (typeof controlsName !== ECMASCRIPT_TYPEOF_RESULTS.STRING || controlsName.length === MATH_COMMON_VALUES.ZERO) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CONTROLS_NAME_TYPE);
        }

        KeyboardControls.#assertSceneArguments(camera, target, element, cameraConstructor, controlsName);

        if (bobbingMode !== null && !Number.isInteger(bobbingMode)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.BOBBING_MODE_TYPE);
        }

        return {
            cameraConstructor,
            controlsName,
            bobbingMode
        };
    }

    /**
     * Applies defaults and validates the camera and movement configuration.
     *
     * @param {KeyboardControlsOptions} options - User configuration.
     * @private
     */
    #configureOptions(options) {
        const defaults = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_DEFAULTS;
        const resolved = {};

        for (const [optionName, defaultValue] of Object.entries(defaults)) {
            const optionValue = options[optionName];
            resolved[optionName] = optionValue === undefined ? defaultValue : optionValue;
        }

        KeyboardControls.#validateResolvedOptions(resolved, this.#controlsName);

        this.#settings       = Object.freeze(resolved);
        this.#azimuthRadians = resolved.azimuthRadians;
        this.#polarRadians   = KeyboardControls.#clamp(
            resolved.polarRadians,
            resolved.minPolarRadians,
            resolved.maxPolarRadians
        );
    }

    /**
     * Keeps validation in one place while preserving the public error contract.
     *
     * @param {KeyboardControlsOptions} options - Options with defaults applied.
     * @param {string} controlsName             - Error context.
     * @private
     */
    static #validateResolvedOptions(options, controlsName) {
        const errors = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;

        if (!Number.isFinite(options.groundY)) {
            throw new TypeError(errors.NUMBER(controlsName, 'groundY'));
        }

        if (!Number.isFinite(options.azimuthRadians) || !Number.isFinite(options.polarRadians)) {
            throw new TypeError(errors.NUMBER_PAIR(controlsName, 'azimuthRadians', 'polarRadians'));
        }

        if (!Number.isFinite(options.minPolarRadians) || !Number.isFinite(options.maxPolarRadians)) {
            throw new TypeError(errors.NUMBER_PAIR(controlsName, 'minPolarRadians', 'maxPolarRadians'));
        }

        if (options.minPolarRadians > options.maxPolarRadians) {
            throw new RangeError(errors.POLAR_RANGE(controlsName));
        }

        const rules = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_BOUND_RULES;

        for (const { fields, allowZero } of rules) {
            KeyboardControls.#validateBoundedOptions(options, fields, controlsName, allowZero);
        }
    }

    /**
     * Validates numeric option groups with a shared lower-bound rule.
     *
     * @param {KeyboardControlsOptions} options - Resolved options.
     * @param {string[]} fields                 - Names of numeric options.
     * @param {string} controlsName             - Error context.
     * @param {boolean} allowZero               - Whether zero is permitted.
     * @private
     */
    static #validateBoundedOptions(options, fields, controlsName, allowZero) {
        const errors = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;

        for (const field of fields) {
            const value        = options[field];
            const isOutOfRange = allowZero
                ? value < MATH_COMMON_VALUES.ZERO
                : value <= MATH_COMMON_VALUES.ZERO;

            if (!Number.isFinite(value) || isOutOfRange) {
                const message = allowZero
                    ? errors.NON_NEGATIVE(controlsName, field)
                    : errors.POSITIVE(controlsName, field);

                throw new RangeError(message);
            }
        }
    }

    /**
     * Reuses the same callback references for both event registration and removal.
     *
     * @private
     */
    #initializeEventHandlers() {
        this.#eventHandlers = Object.freeze({
            pointerDown        : (event) => this.#handlePointerDown(event),
            pointerMove        : (event) => this.#handlePointerMove(event),
            pointerEnd         : (event) => this.#handlePointerEnd(event),
            lostPointerCapture : (event) => this.#handleLostPointerCapture(event),
            keyDown            : (event) => this.#handleKeyDown(event),
            keyUp              : (event) => this.#handleKeyUp(event),
            contextMenu        : (event) => event.preventDefault(),
            blur               : () => this.#handleBlur()
        });
    }

    /**
     * Releases pointer capture and clears held keys when the window loses focus.
     *
     * @private
     */
    #handleBlur() {
        this.#releasePointerCapture();
        this.#resetInputStates();
    }

    /**
     * Ensures a disposed controller cannot be reactivated.
     *
     * @private
     */
    #assertNotDisposed() {
        if (this.#isDisposed) {
            throw new Error(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.DISPOSED(this.#controlsName));
        }
    }

    /**
     * Shares physics between controllers attached to the same target.
     *
     * @param {Object3D} target                 - Controlled target.
     * @param {number} groundY                  - Ground height.
     * @returns {KeyboardControlsMovementState} - Shared state.
     * @private
     */
    static #acquireMovementState(target, groundY) {
        let state = KeyboardControls.#sharedMovementStates.get(target);

        if (!state) {
            state = {
                verticalVelocity : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE,
                isGrounded       : target.position.y <= groundY,
                references       : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE
            };

            KeyboardControls.#sharedMovementStates.set(target, state);
        }

        state.references += MATH_COMMON_VALUES.UNIT;
        return state;
    }

    /**
     * Releases a shared movement state when a controller stops using its target.
     *
     * @param {Object3D} target - Target that is no longer controlled.
     * @private
     */
    static #releaseMovementState(target) {
        const state = KeyboardControls.#sharedMovementStates.get(target);
        state.references -= MATH_COMMON_VALUES.UNIT;

        if (state.references === KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE) {
            KeyboardControls.#sharedMovementStates.delete(target);
        }
    }

    /**
     * Tracks touch-action overrides shared by controls on one element.
     *
     * @param {HTMLElement} element - Controls element.
     * @private
     */
    static #acquireTouchAction(element) {
        let claim = KeyboardControls.#touchActionClaims.get(element);

        if (!claim) {
            claim = {
                original   : element.style.touchAction,
                references : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE
            };

            KeyboardControls.#touchActionClaims.set(element, claim);
            element.style.touchAction = KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM.TOUCH_ACTION_NONE;
        }

        claim.references += MATH_COMMON_VALUES.UNIT;
    }

    /**
     * Restores the original touch-action after the last controller is removed.
     *
     * @param {HTMLElement} element - Controls element.
     * @private
     */
    static #releaseTouchAction(element) {
        const claim       = KeyboardControls.#touchActionClaims.get(element);
        claim.references -= MATH_COMMON_VALUES.UNIT;

        if (claim.references === KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE) {
            element.style.touchAction = claim.original;
            KeyboardControls.#touchActionClaims.delete(element);
        }
    }

    /**
     * Ignores movement shortcuts while the user is editing text.
     *
     * @param {EventTarget | null} target - Keyboard event target.
     * @returns {boolean}                 - Whether the target accepts text input.
     * @private
     */
    static #isEditableTarget(target) {
        if (!target || typeof target !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
            return false;
        }

        return target.isContentEditable === true
            || target.tagName === KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM.INPUT
            || target.tagName === KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM.TEXTAREA
            || target.tagName === KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM.SELECT;
    }

    /**
     * True when the run action is currently held.
     *
     * @returns {boolean}
     * @private
     */
    get #isRunning() {
        return this.#pressedRunKeys.size > MATH_COMMON_VALUES.ZERO;
    }

    /**
     * Initializes or clears the state of every supported input action.
     *
     * @private
     */
    #resetInputStates() {
        this.#actionStates.clear();
        this.#pressedRunKeys.clear();
    }

    /**
     * Releases this controller's claims on the target and the input element.
     *
     * @private
     */
    #releaseSharedResources() {
        KeyboardControls.#releaseMovementState(this.#target);
        KeyboardControls.#releaseTouchAction(this.#element);
    }

    /**
     * Removes partially registered handlers if input registration fails.
     *
     * @private
     */
    #addEventListeners() {
        try {
            this.#updateEventListeners(KeyboardControlsConstants.KEYBOARD_CONTROLS_LISTENER_METHODS.ADD);
        } catch (error) {
            this.#removeEventListeners();
            throw error;
        }
    }

    /**
     * Removes input event listeners.
     *
     * @private
     */
    #removeEventListeners() {
        this.#updateEventListeners(KeyboardControlsConstants.KEYBOARD_CONTROLS_LISTENER_METHODS.REMOVE);
    }

    /**
     * Registers or removes exactly the same set of handlers.
     *
     * @param {string} method - `EventTarget` listener method.
     * @private
     */
    #updateEventListeners(method) {
        const events  = KeyboardControlsConstants.KEYBOARD_CONTROLS_EVENTS;
        const element = this.#element;

        element[method](events.POINTER_DOWN         , this.#eventHandlers.pointerDown);
        window[method](events.POINTER_MOVE          , this.#eventHandlers.pointerMove);
        window[method](events.POINTER_UP            , this.#eventHandlers.pointerEnd);
        window[method](events.POINTER_CANCEL        , this.#eventHandlers.pointerEnd);
        element[method](events.LOST_POINTER_CAPTURE , this.#eventHandlers.lostPointerCapture);
        window[method](events.KEY_DOWN              , this.#eventHandlers.keyDown);
        window[method](events.KEY_UP                , this.#eventHandlers.keyUp);
        element[method](events.CONTEXT_MENU         , this.#eventHandlers.contextMenu);
        window[method](events.WINDOW_BLUR           , this.#eventHandlers.blur);
    }

    /**
     * Computes movement intent from the current action states.
     *
     * @param {number} deltaSeconds - Time delta in seconds.
     * @returns {MovementData}      - Movement offsets, activity and frame speed.
     * @private
     */
    #computeMovement(deltaSeconds) {
        const actions      = KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS;
        const forwardInput = this.#getActionValue(actions.FORWARD, actions.BACKWARD);
        const rightInput   = this.#getActionValue(actions.RIGHT, actions.LEFT);
        const inputLength  = Math.hypot(forwardInput, rightInput);
        const isMoving     = inputLength > KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.INPUT_EPSILON;
        const speed        = this.#getFrameMovementSpeed(deltaSeconds);

        if (!isMoving) {
            return {
                moveX : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE,
                moveZ : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE,
                isMoving,
                speed
            };
        }

        const { moveX, moveZ } = this.#computeWorldMovement(forwardInput, rightInput, inputLength, speed);

        return {
            moveX,
            moveZ,
            isMoving,
            speed
        };
    }

    /**
     * Returns frame distance, including the running multiplier when active.
     *
     * @param {number} deltaSeconds - Frame duration.
     * @returns {number}            - Frame movement distance.
     * @private
     */
    #getFrameMovementSpeed(deltaSeconds) {
        const speedScale = this.#isRunning
            ? this.#settings.runSpeedMultiplier
            : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.DEFAULT_SPEED_SCALE;

        const speed = this.#settings.moveSpeed * speedScale * deltaSeconds;

        if (!Number.isFinite(speed)) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.FINITE_MOVEMENT(this.#controlsName);
            throw new RangeError(message);
        }

        return speed;
    }

    /**
     * Rotates normalized input from camera-local into world space.
     *
     * @param {number} forwardInput             - Forward movement intent.
     * @param {number} rightInput               - Lateral movement intent.
     * @param {number} inputLength              - Combined input length.
     * @param {number} speed                    - Distance to move this frame.
     * @returns {KeyboardControlsWorldMovement} - World movement offsets.
     * @private
     */
    #computeWorldMovement(forwardInput, rightInput, inputLength, speed) {
        const normalizedForward = forwardInput / inputLength;
        const normalizedRight   = rightInput / inputLength;
        const yawSin            = Math.sin(this.#azimuthRadians);
        const yawCos            = Math.cos(this.#azimuthRadians);
        const forwardX          = -yawSin;
        const forwardZ          = -yawCos;
        const rightX            = yawCos;
        const rightZ            = -yawSin;

        return {
            moveX : (forwardX * normalizedForward + rightX * normalizedRight) * speed,
            moveZ : (forwardZ * normalizedForward + rightZ * normalizedRight) * speed
        };
    }

    /**
     * Applies movement and jump physics to the target.
     *
     * @param {MovementData} movement - Movement data.
     * @param {number} deltaSeconds   - Time delta in seconds.
     * @private
     */
    #applyMovement(movement, deltaSeconds) {
        KeyboardControls.assertMovementData(movement, `${this.#controlsName}.#applyMovement`);
        this.#applyHorizontalMovement(movement);
        this.#applyVerticalMovement(deltaSeconds);
    }

    /**
     * Updates the target position and facing direction on the ground plane.
     *
     * @param {MovementData} movement - Movement data.
     * @private
     */
    #applyHorizontalMovement(movement) {
        const position = this.#target.position;
        position.x += movement.moveX;
        position.z += movement.moveZ;

        this.updateTargetRotation(this.#target, movement, this.#azimuthRadians);
    }

    /**
     * Aligns a grounded target with the floor before jumping or applying gravity.
     *
     * @param {number} deltaSeconds - Frame duration.
     * @private
     */
    #applyVerticalMovement(deltaSeconds) {
        const movementState = this.#movementState;
        const position      = this.#target.position;
        const groundY       = this.#settings.groundY;

        if (movementState.isGrounded) {
            if (position.y < groundY) {
                position.y = groundY;
            } else if (position.y > groundY) {
                movementState.isGrounded = false;
            }
        }

        const isJumpPressed = this.#actionStates.get(KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS.JUMP);

        if (isJumpPressed && movementState.isGrounded) {
            movementState.verticalVelocity = this.#settings.jumpSpeed;
            movementState.isGrounded       = false;
        }

        if (!movementState.isGrounded) {
            this.#advanceVerticalMovement(deltaSeconds);
        }
    }

    /**
     * Integrates gravity and lands the shared target when it reaches the ground.
     *
     * @param {number} deltaSeconds - Frame duration.
     * @private
     */
    #advanceVerticalMovement(deltaSeconds) {
        const movementState = this.#movementState;
        const position      = this.#target.position;

        movementState.verticalVelocity -= this.#settings.gravity * deltaSeconds;
        position.y += movementState.verticalVelocity * deltaSeconds;

        if (position.y <= this.#settings.groundY) {
            position.y                     = this.#settings.groundY;
            movementState.verticalVelocity = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;
            movementState.isGrounded       = true;
        }
    }

    /**
     * Computes camera bobbing for the current frame.
     *
     * @param {number} deltaSeconds - Frame duration.
     * @param {boolean} isMoving    - True when the character moves.
     * @returns {CameraState}       - Current camera angles and bobbing offsets.
     * @private
     */
    #computeCameraState(deltaSeconds, isMoving) {
        const { bobbingOffset, bobbingPitch } = this.#computeBobbing(deltaSeconds, isMoving);

        return {
            azimuthRadians : this.#azimuthRadians,
            polarRadians   : this.#polarRadians,
            bobbingOffset,
            bobbingPitch
        };
    }

    /**
     * Advances the bobbing phase only when the camera requests it.
     *
     * @param {number} deltaSeconds           - Frame duration.
     * @param {boolean} isMoving              - Whether any movement is active.
     * @returns {KeyboardControlsBobbingData} - Camera bobbing offsets.
     * @private
     */
    #computeBobbing(deltaSeconds, isMoving) {
        if (this.#bobbingMode === null || this.#camera.mode !== this.#bobbingMode || !isMoving) {
            this.#bobbingPhase = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

            return {
                bobbingOffset : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE,
                bobbingPitch  : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE
            };
        }

        const isRunning = this.#isRunning;
        const frequency = isRunning
            ? this.#settings.bobbingFrequencyRun
            : this.#settings.bobbingFrequencyWalk;

        const amplitude = isRunning
            ? this.#settings.bobbingAmplitudeRun
            : this.#settings.bobbingAmplitudeWalk;

        this.#bobbingPhase += frequency * deltaSeconds;
        const bobbingSin = Math.sin(this.#bobbingPhase);

        return {
            bobbingOffset : bobbingSin * amplitude,
            bobbingPitch  : bobbingSin * this.#settings.bobbingPitchAmplitudeRadians
        };
    }

    /**
     * Returns a signed input value based on forward/backward action states.
     *
     * @param {string} positiveAction - Action mapped to `+1`.
     * @param {string} negativeAction - Action mapped to `-1`.
     * @returns {number}              - Input value in range [-1, 1].
     * @private
     */
    #getActionValue(positiveAction, negativeAction) {
        const positive = this.#actionStates.get(positiveAction)
            ? KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.FORWARD_INPUT
            : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

        const negative = this.#actionStates.get(negativeAction)
            ? KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.BACKWARD_INPUT
            : KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.NONE;

        return positive + negative;
    }

    /**
     * Begins a primary-button pointer drag.
     *
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerDown(event) {
        this.#assertPointerEvent(event, KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_DOWN);

        const primaryButton   = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.ROTATE_POINTER_BUTTON;
        const isPrimaryButton = event.button === primaryButton;

        if (!isPrimaryButton || this.#hasActivePointer()) {
            return;
        }

        if (!KeyboardControls.#hasValidPointerCoordinates(event)) {
            return;
        }

        this.#element.setPointerCapture(event.pointerId);
        this.#capturedPointerId = event.pointerId;
        this.#rememberPointerPosition(event);
        event.preventDefault();
    }

    /**
     * Applies pointer movement to yaw and pitch.
     *
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerMove(event) {
        this.#assertPointerEvent(event, KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_MOVE);

        if (!this.#isCapturedPointer(event.pointerId)
            || !KeyboardControls.#hasValidPointerCoordinates(event)) {
            return;
        }

        const deltaX = event.clientX - this.#previousPointerX;
        const deltaY = event.clientY - this.#previousPointerY;
        this.#rememberPointerPosition(event);
        this.#applyPointerRotation(deltaX, deltaY);
        event.preventDefault();
    }

    /**
     * Ends a pointer drag for pointerup or pointercancel.
     *
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #handlePointerEnd(event) {
        this.#assertPointerEvent(event, KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES.POINTER_END);

        if (!this.#isCapturedPointer(event.pointerId)) {
            return;
        }

        this.#releasePointerCapture();
        event.preventDefault();
    }

    /**
     * Validates the shape expected from the DOM event handler.
     *
     * @param {PointerEvent} event - Pointer event.
     * @param {string} method      - Method name used in errors.
     * @private
     */
    #assertPointerEvent(event, method) {
        if (event === null || typeof event !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.POINTER_EVENT(
                this.#controlsName,
                method
            );

            throw new TypeError(message);
        }
    }

    /**
     * Checks that both pointer coordinates can be used for camera rotation.
     *
     * @param {PointerEvent} event - Pointer event.
     * @returns {boolean}          - Whether both client coordinates are finite.
     * @private
     */
    static #hasValidPointerCoordinates(event) {
        return Number.isFinite(event.clientX) && Number.isFinite(event.clientY);
    }

    /**
     * Stores pointer coordinates for calculating the next drag delta.
     *
     * @param {PointerEvent} event - Pointer event.
     * @private
     */
    #rememberPointerPosition(event) {
        this.#previousPointerX = event.clientX;
        this.#previousPointerY = event.clientY;
    }

    /**
     * Rotates the camera with the current pointer delta.
     *
     * @param {number} deltaX - Pointer movement along X.
     * @param {number} deltaY - Pointer movement along Y.
     * @private
     */
    #applyPointerRotation(deltaX, deltaY) {
        const rotationStep     = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.ROTATION_RADIANS_PER_PIXEL * this.#settings.rotationSpeed;
        const nextPolarRadians = this.#polarRadians - deltaY * rotationStep;

        this.#azimuthRadians -= deltaX * rotationStep;
        this.#polarRadians    = KeyboardControls.#clamp(
            nextPolarRadians,
            this.#settings.minPolarRadians,
            this.#settings.maxPolarRadians
        );
    }

    /**
     * Checks whether the controls currently own a pointer drag.
     *
     * @returns {boolean} - True if any pointer drag is active.
     * @private
     */
    #hasActivePointer() {
        return this.#capturedPointerId !== KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
    }

    /**
     * Checks whether a pointer event belongs to the current drag.
     *
     * @param {number} pointerId - Candidate pointer identifier.
     * @returns {boolean}        - True if the id matches the active pointer.
     * @private
     */
    #isCapturedPointer(pointerId) {
        return this.#hasActivePointer() && pointerId === this.#capturedPointerId;
    }

    /**
     * Discards a pointer drag after the browser revokes pointer capture.
     *
     * @param {PointerEvent} event - Lost pointer capture event.
     * @private
     */
    #handleLostPointerCapture(event) {
        if (event.pointerId === this.#capturedPointerId) {
            this.#capturedPointerId = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;
        }
    }

    /**
     * Releases pointer capture if the pointer is still owned by this element.
     *
     * @private
     */
    #releasePointerCapture() {
        const pointerId         = this.#capturedPointerId;
        this.#capturedPointerId = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET;

        if (pointerId === KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES.POINTER_ID_RESET) {
            return;
        }

        if (this.#element.hasPointerCapture(pointerId)) {
            this.#element.releasePointerCapture(pointerId);
        }
    }

    /**
     * Processes a keyboard keydown event.
     *
     * @param {KeyboardEvent} event - Keyboard event.
     * @private
     */
    #handleKeyDown(event) {
        this.#handleKeyboardEvent(event, true, KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES.KEY_DOWN);
    }

    /**
     * Processes a keyboard keyup event.
     *
     * @param {KeyboardEvent} event - Keyboard event.
     * @private
     */
    #handleKeyUp(event) {
        this.#handleKeyboardEvent(event, false, KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES.KEY_UP);
    }

    /**
     * Updates the action map while letting text editors and browser shortcuts work.
     *
     * @param {KeyboardEvent} event - Keyboard event.
     * @param {boolean} isPressed   - Keydown if true, keyup otherwise.
     * @param {string} handlerName  - Error context.
     * @private
     */
    #handleKeyboardEvent(event, isPressed, handlerName) {
        if (event === null || typeof event !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT) {
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.KEY_EVENT(
                this.#controlsName,
                handlerName
            );

            throw new TypeError(message);
        }

        const isReservedInput = KeyboardControls.#isEditableTarget(event.target)
            || event.ctrlKey
            || event.metaKey
            || event.altKey;

        if (isPressed && isReservedInput) {
            return;
        }

        const action = KeyboardControls.#mapEventToAction(event);

        if (action === null) {
            return;
        }

        action === KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS.RUN
            ? this.#updateRunKeys(event.code, isPressed)
            : this.#actionStates.set(action, isPressed);

        if (!isReservedInput) {
            event.preventDefault();
        }
    }

    /**
     * Tracks each Shift key once. An unidentified release clears the run state.
     *
     * @param {string | undefined} code - Physical key code when available.
     * @param {boolean} isPressed       - 'true' for keydown, 'false' for keyup.
     * @private
     */
    #updateRunKeys(code, isPressed) {
        const codes      = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_CODES;
        const fallback   = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_VALUES.RUN;
        const isPhysical = code === codes.RUN || code === codes.RUN_RIGHT;

        if (isPressed) {
            this.#pressedRunKeys.add(isPhysical ? code : fallback);
        } else if (isPhysical) {
            this.#pressedRunKeys.delete(code);
            this.#pressedRunKeys.delete(fallback);
        } else {
            this.#pressedRunKeys.clear();
        }
    }

    /**
     * Maps keyboard events to action constants.
     *
     * @param {KeyboardEvent} event - Keyboard event.
     * @returns {string | null}     - Action id or null if not mapped.
     * @private
     */
    static #mapEventToAction(event) {
        if (typeof event.code === ECMASCRIPT_TYPEOF_RESULTS.STRING && event.code.length > MATH_COMMON_VALUES.ZERO) {
            const mappedCode = KeyboardControls.#mapCodeToAction(event.code);

            if (mappedCode !== null) {
                return mappedCode;
            }
        }

        if (typeof event.key === ECMASCRIPT_TYPEOF_RESULTS.STRING && event.key.length > MATH_COMMON_VALUES.ZERO) {
            return KeyboardControls.#mapKeyToAction(event.key);
        }

        return null;
    }

    /**
     * Maps `KeyboardEvent.key` values to actions.
     *
     * @param {string} key      - Keyboard event key.
     * @returns {string | null} - Action or null for an unknown key.
     * @private
     */
    static #mapKeyToAction(key) {
        const actions       = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_TO_ACTION;
        const normalizedKey = key.toLowerCase();
        return Object.hasOwn(actions, normalizedKey) ? actions[normalizedKey] : null;
    }

    /**
     * Maps `KeyboardEvent.code` values to actions.
     *
     * @param {string} code     - Physical key identifier.
     * @returns {string | null} - Action or null for an unknown code.
     * @private
     */
    static #mapCodeToAction(code) {
        const actions = KeyboardControlsConstants.KEYBOARD_CONTROLS_CODE_TO_ACTION;
        return Object.hasOwn(actions, code) ? actions[code] : null;
    }

    /**
     * Clamps a numeric value to an inclusive range.
     *
     * @param {number} value - Value to clamp.
     * @param {number} min   - Inclusive lower bound.
     * @param {number} max   - Inclusive upper bound.
     * @returns {number}     - Clamped value.
     * @private
     */
    static #clamp(value, min, max) {
        return Math.min(Math.max(value, min), max);
    }

    /**
     * Validates the movement shape received by a concrete controls class.
     *
     * @param {unknown} movement - Candidate movement data.
     * @param {string} [context] - Error message context.
     * @returns {void}
     * @throws {TypeError}       - When `movement` does not match {@link MovementData}.
     */
    static assertMovementData(movement, context = 'KeyboardControls.assertMovementData') {
        if (movement === null
            || typeof movement !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT
            || Array.isArray(movement)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.MOVEMENT_TYPE(context));
        }

        if (!Number.isFinite(movement.moveX) || !Number.isFinite(movement.moveZ)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.MOVEMENT_COMPONENTS(context));
        }

        if (typeof movement.isMoving !== ECMASCRIPT_TYPEOF_RESULTS.BOOLEAN) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.MOVEMENT_FLAG(context));
        }

        if (!Number.isFinite(movement.speed)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.MOVEMENT_SPEED(context));
        }
    }

    /**
     * Validates the camera state received by a concrete controls class.
     *
     * @param {unknown} cameraState - Candidate camera state.
     * @param {string} [context]    - Error message context.
     * @returns {void}
     * @throws {TypeError}          - When `cameraState` does not match {@link CameraState}.
     */
    static assertCameraState(cameraState, context = 'KeyboardControls.assertCameraState') {
        if (cameraState === null || typeof cameraState !== ECMASCRIPT_TYPEOF_RESULTS.OBJECT || Array.isArray(cameraState)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_TYPE(context));
        }

        if (!Number.isFinite(cameraState.azimuthRadians) || !Number.isFinite(cameraState.polarRadians)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_ANGLES(context));
        }

        if (!Number.isFinite(cameraState.bobbingOffset) || !Number.isFinite(cameraState.bobbingPitch)) {
            throw new TypeError(KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.CAMERA_STATE_BOBBING(context));
        }
    }
}
