import test                           from 'node:test';
import assert                         from 'node:assert/strict';
import * as KeyboardControlsConstants from '../../../core/constants/keyboard-controls.js';
import { KeyboardControls }           from '../../../core/controls/keyboard-controls.js';
import { Camera }                     from '../../../core/scene/camera.js';
import { Object3D }                   from '../../../core/scene/object3d.js';
import { withControlsEnvironment }    from '../../helpers/controls-test-fixtures.mjs';
import { TestConstants }              from '../../helpers/test-constants.js';
import * as MathTestConstants         from '../../test-constants/math.js';
import {
    KEYBOARD_CONTROLS_TEST_KEYS,
    KEYBOARD_CONTROLS_TEST_EVENTS,
    KEYBOARD_CONTROLS_TEST_DOM,
    KEYBOARD_CONTROLS_EXPECTED_DEFAULTS,
    KEYBOARD_CONTROLS_EXPECTED_OPTIONS,
    KEYBOARD_CONTROLS_TEST_FALLBACK_KEYS,
    KEYBOARD_CONTROLS_TEST_OPTION_FIELDS
} from '../../test-constants/keyboard-controls.js';

class TestKeyboardControls extends KeyboardControls {
    lastMovement    = null;
    lastCameraState = null;
    lastCamera      = null;
    lastTarget      = null;
    lastRotation    = null;

    updateTargetRotation(target, movement, azimuthRadians) {
        super.updateTargetRotation(target, movement, azimuthRadians);
        this.lastRotation = { target, movement, azimuthRadians };
    }

    applyCameraTransform(movement, cameraState, camera, target) {
        this.lastMovement    = movement;
        this.lastCameraState = cameraState;
        this.lastCamera      = camera;
        this.lastTarget      = target;
    }
}

class KeyboardControlsTestFixtures {
    static ZERO                   = 0;
    static NEGATIVE_VALUE         = -1;
    static FRAME_SECONDS          = 0.1;
    static WALK_SECONDS           = 0.5;
    static ZERO_FRAME_SECONDS     = 0;
    static NEGATIVE_FRAME_SECONDS = -1;
    static MOVE_SPEED             = 4;
    static RUN_MULTIPLIER         = 2;

    static POINTER_ID              = 7;
    static UNRELATED_POINTER_ID    = 8;
    static RESET_POINTER_ID        = -1;
    static INVALID_POINTER_ID      = -2;
    static POINTER_START           = 100;
    static POINTER_MOVE_X          = 110;
    static POINTER_RIGHT_X         = 120;
    static POINTER_DOWN_Y          = 200;
    static POINTER_UP_Y            = 0;
    static UNRELATED_POINTER_COORD = 1;

    static EXPECTED_LISTENER_COUNT = 1;
    static EXPECTED_GETTER_READS   = 1;
    static GETTER_READ_INCREMENT   = 1;

    static EXPECTED_DIAGONAL_DISTANCE = 2;
    static EXPECTED_WALK              = -2;
    static EXPECTED_RUN               = -4;
    static EXPECTED_JUMP_HEIGHT       = 0.322;

    static GROUND_HEIGHT          = 0;
    static ELEVATED_TARGET_HEIGHT = 2;
    static LANDING_FRAME_COUNT    = 15;
    static FRAME_INDEX_INCREMENT  = 1;

    static MAXIMUM_POLAR_RADIANS    = 1;
    static MINIMUM_POLAR_RADIANS    = -1;
    static OUTSIDE_POLAR_RADIANS    = 10;
    static POINTER_POLAR_LIMIT      = 0.05;
    static EXPECTED_POINTER_AZIMUTH = -0.1;

    static ZERO_BOBBING_MODE         = 0;
    static ACTIVE_BOBBING_MODE       = 1;
    static INACTIVE_BOBBING_MODE     = 0;
    static INVALID_BOBBING_MODE      = 0.5;
    static INVALID_BOBBING_MODE_NAME = 'BOBBING';
    static INVALID_NUMERIC_FLAG      = 1;
    static INVALID_MOVEMENT_FLAG     = 0;

    static BOBBING_FRAME_SECONDS   = 0.25;
    static WALK_BOBBING_AMPLITUDE  = 0.2;
    static RUN_BOBBING_AMPLITUDE   = 0.4;
    static WALK_BOBBING_FREQUENCY  = 2;
    static RUN_BOBBING_FREQUENCY   = 4;
    static BOBBING_PITCH_AMPLITUDE = 0.1;

    static EXPECTED_WALK_PHASE          = 0.5;
    static EXPECTED_RUN_PHASE           = 1.5;
    static EXPECTED_WALK_BOBBING_OFFSET = Math.sin(this.EXPECTED_WALK_PHASE) * this.WALK_BOBBING_AMPLITUDE;
    static EXPECTED_WALK_BOBBING_PITCH  = Math.sin(this.EXPECTED_WALK_PHASE) * this.BOBBING_PITCH_AMPLITUDE;
    static EXPECTED_RUN_BOBBING_OFFSET  = Math.sin(this.EXPECTED_RUN_PHASE) * this.RUN_BOBBING_AMPLITUDE;
    static EXPECTED_DEFAULT_MOVE_SPEED  = KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.MOVE_SPEED;

    static EPSILON                 = 1e-9;
    static INVALID_ENABLED_VALUE   = 1;
    static INVALID_FINITE          = MathTestConstants.MATH_NON_FINITE_VALUES;
    static INVALID_OPTIONS         = Object.freeze([null, [], 'bad', 1, false]);
    static INVALID_DATA_CONTAINERS = Object.freeze([null, undefined, [], false, 1]);
    static INVALID_COMPONENTS      = Object.freeze([false, undefined, ...this.INVALID_FINITE]);
    static INVALID_DELTA_VALUES    = Object.freeze([...this.INVALID_FINITE, null, '0']);

    static MODIFIER_KEYS       = Object.freeze(['ctrlKey', 'metaKey', 'altKey']);
    static MOVEMENT_FIELDS     = Object.freeze(['moveX', 'moveZ', 'speed']);
    static CAMERA_STATE_FIELDS = Object.freeze([
        'azimuthRadians',
        'polarRadians',
        'bobbingOffset',
        'bobbingPitch'
    ]);

    static INVALID_CONFIGS = Object.freeze([
        Object.freeze({ cameraConstructor : this.INVALID_NUMERIC_FLAG }),
        Object.freeze({ controlsName      : TestConstants.EMPTY_STRING_CHAR }),
        Object.freeze({ controlsName      : this.INVALID_NUMERIC_FLAG }),
        Object.freeze({ bobbingMode       : this.INVALID_BOBBING_MODE_NAME }),
        Object.freeze({ bobbingMode       : this.INVALID_BOBBING_MODE })
    ]);

    static EDITABLE_TAGS = Object.freeze([
        KEYBOARD_CONTROLS_TEST_DOM.INPUT_TAG,
        KEYBOARD_CONTROLS_TEST_DOM.TEXTAREA_TAG,
        KEYBOARD_CONTROLS_TEST_DOM.SELECT_TAG
    ]);

    static POINTER_END_EVENTS = Object.freeze([
        KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_UP,
        KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_CANCEL
    ]);

    static WINDOW_INPUT_EVENTS = Object.freeze([
        KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
        ...this.POINTER_END_EVENTS,
        KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN,
        KEYBOARD_CONTROLS_TEST_EVENTS.KEY_UP
    ]);

    static KEY_CASES = Object.freeze([
        KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
        KEYBOARD_CONTROLS_TEST_KEYS.BACKWARD,
        KEYBOARD_CONTROLS_TEST_KEYS.LEFT,
        KEYBOARD_CONTROLS_TEST_KEYS.RIGHT,
        KEYBOARD_CONTROLS_TEST_KEYS.RUN,
        KEYBOARD_CONTROLS_TEST_KEYS.JUMP
    ]);

    static FALLBACK_KEYS = Object.freeze(Object.values(KEYBOARD_CONTROLS_TEST_FALLBACK_KEYS));

    static CAMERA_OPTIONS = Object.freeze({
        moveSpeed          : this.MOVE_SPEED,
        runSpeedMultiplier : this.RUN_MULTIPLIER
    });

    static ZERO_OPTIONS = Object.freeze({
        groundY                      : this.GROUND_HEIGHT,
        azimuthRadians               : this.ZERO,
        polarRadians                 : this.OUTSIDE_POLAR_RADIANS,
        minPolarRadians              : this.MINIMUM_POLAR_RADIANS,
        maxPolarRadians              : this.MAXIMUM_POLAR_RADIANS,
        bobbingAmplitudeWalk         : this.ZERO,
        bobbingAmplitudeRun          : this.ZERO,
        bobbingPitchAmplitudeRadians : this.ZERO
    });

    static INVALID_POLAR_OPTIONS = Object.freeze({
        minPolarRadians : this.MAXIMUM_POLAR_RADIANS,
        maxPolarRadians : this.MINIMUM_POLAR_RADIANS
    });

    static POINTER_OPTIONS = Object.freeze({
        azimuthRadians  : this.ZERO,
        polarRadians    : this.ZERO,
        minPolarRadians : -this.POINTER_POLAR_LIMIT,
        maxPolarRadians : this.POINTER_POLAR_LIMIT
    });

    static BOBBING_OPTIONS = Object.freeze({
        bobbingAmplitudeWalk         : this.WALK_BOBBING_AMPLITUDE,
        bobbingAmplitudeRun          : this.RUN_BOBBING_AMPLITUDE,
        bobbingFrequencyWalk         : this.WALK_BOBBING_FREQUENCY,
        bobbingFrequencyRun          : this.RUN_BOBBING_FREQUENCY,
        bobbingPitchAmplitudeRadians : this.BOBBING_PITCH_AMPLITUDE
    });

    static POINTER_DOWN = Object.freeze({
        button    : KEYBOARD_CONTROLS_TEST_DOM.PRIMARY_BUTTON,
        pointerId : this.POINTER_ID,
        clientX   : this.POINTER_START,
        clientY   : this.POINTER_START
    });

    static POINTER_RIGHT_DOWN = Object.freeze({
        pointerId : this.POINTER_ID,
        clientX   : this.POINTER_RIGHT_X,
        clientY   : this.POINTER_DOWN_Y
    });

    static POINTER_LEFT_UP = Object.freeze({
        pointerId : this.POINTER_ID,
        clientX   : this.POINTER_START,
        clientY   : this.POINTER_UP_Y
    });

    static POINTER_WITHOUT_CAPTURE = Object.freeze({
        pointerId : this.RESET_POINTER_ID,
        clientX   : this.UNRELATED_POINTER_COORD,
        clientY   : this.UNRELATED_POINTER_COORD
    });

    static UNRELATED_POINTER = Object.freeze({
        pointerId : this.UNRELATED_POINTER_ID,
        clientX   : this.UNRELATED_POINTER_COORD,
        clientY   : this.UNRELATED_POINTER_COORD
    });

    static INVALID_POINTER_MOVE = Object.freeze({
        pointerId : this.POINTER_ID,
        clientX   : Number.POSITIVE_INFINITY,
        clientY   : this.POINTER_UP_Y
    });

    static VALID_POINTER_MOVE = Object.freeze({
        pointerId : this.POINTER_ID,
        clientX   : this.POINTER_MOVE_X,
        clientY   : this.POINTER_START
    });

    static MOVEMENT_DATA = Object.freeze({
        moveX    : 1,
        moveZ    : 2,
        isMoving : true,
        speed    : 3
    });

    static CAMERA_STATE = Object.freeze({
        azimuthRadians : this.ZERO,
        polarRadians   : this.ZERO,
        bobbingOffset  : this.ZERO,
        bobbingPitch   : this.ZERO
    });

    static createControls(
        env,
        options = this.CAMERA_OPTIONS,
        config  = {},
        target  = new Object3D(),
        element = env.createElement()
    ) {
        const camera   = new Camera();
        const controls = new TestKeyboardControls(camera, target, element, options, config);
        return { camera, target, element, controls };
    }

    static press(window, input, options = {}) {
        return window.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN, {
            ...input,
            ...options
        });
    }

    static release(window, input, options = {}) {
        return window.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_UP, {
            ...input,
            ...options
        });
    }

    static startPointerDrag(element, properties = this.POINTER_DOWN) {
        return element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_DOWN, properties);
    }

    static assertNear(actual, expected) {
        assert.ok(Math.abs(actual - expected) < this.EPSILON, `Expected ${actual} to equal ${expected}.`);
    }
}

test("'KeyboardControls' constructor should attach input listeners and preserve public options defaults", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const expectedListenerCount = KeyboardControlsTestFixtures.EXPECTED_LISTENER_COUNT;
        const expectedTouchAction   = KEYBOARD_CONTROLS_TEST_DOM.DISABLED_TOUCH_ACTION;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        const events                = KEYBOARD_CONTROLS_TEST_EVENTS;

        // Act
        const actualListenerCount   = env.window.listenerCount(events.KEY_DOWN);

        // Assert
        assert.equal(actualListenerCount, expectedListenerCount);
        assert.equal(element.style.touchAction, expectedTouchAction);
        assert.equal(element.listenerCount(events.POINTER_DOWN), expectedListenerCount);
        assert.equal(element.listenerCount(events.LOST_POINTER_CAPTURE), expectedListenerCount);
        controls.dispose();
    });
});

test("'KeyboardControls' constructor should reject invalid camera, target, element and options types", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera         = new Camera();
        const target         = new Object3D();
        const element        = env.createElement();
        const invalidOptions = KeyboardControlsTestFixtures.INVALID_OPTIONS;

        // Act & Assert
        for (const options of invalidOptions) {
            assert.throws(() => new KeyboardControls(camera, target, element, options), TypeError);
        }

        assert.throws(() => new KeyboardControls(null, target, element), TypeError);
        assert.throws(() => new KeyboardControls(camera, {}, element), TypeError);
        assert.throws(() => new KeyboardControls(camera, target, {}), TypeError);

        for (const config of KeyboardControlsTestFixtures.INVALID_CONFIGS) {
            assert.throws(
                () => new KeyboardControls(camera, target, element, {}, config),
                TypeError
            );
        }

        class OtherCamera extends Camera {}

        assert.throws(
            () => new KeyboardControls(camera, target, element, {}, { cameraConstructor: OtherCamera }),
            TypeError
        );
    });
});

test("'KeyboardControls' should reject non-finite values for every numeric option", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera  = new Camera();
        const target  = new Object3D();
        const element = env.createElement();
        const fields  = Object.keys(KEYBOARD_CONTROLS_EXPECTED_OPTIONS);

        // Act & Assert
        for (const field of fields) {
            for (const value of KeyboardControlsTestFixtures.INVALID_FINITE) {
                const options = { [field]: value };
                assert.throws(
                    () => new KeyboardControls(camera, target, element, options),
                    { name: /^(TypeError|RangeError)$/ }
                );
            }
        }
    });
});

test("'KeyboardControls' should use defaults for explicit undefined options and ignore unknown keys", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const defaults          = KEYBOARD_CONTROLS_EXPECTED_OPTIONS;
        const options           = Object.fromEntries(Object.keys(defaults).map((name) => [name, undefined]));
        const frameLength       = KeyboardControlsTestFixtures.WALK_SECONDS;
        const expectedPositionZ = -KeyboardControlsTestFixtures.EXPECTED_DEFAULT_MOVE_SPEED * frameLength;
        let getterReads         = KeyboardControlsTestFixtures.ZERO;

        Object.defineProperty(options, 'moveSpeed', {
            enumerable : true,

            get() {
                getterReads += KeyboardControlsTestFixtures.GETTER_READ_INCREMENT;
                return undefined;
            }
        });

        Object.defineProperty(options, 'unknownOption', {
            enumerable : true,

            get() {
                throw new Error('Unknown options must not be accessed.');
            }
        });

        // Act
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env, options);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(frameLength);

        // Assert
        KeyboardControlsTestFixtures.assertNear(target.position.z, expectedPositionZ);
        assert.equal(getterReads, KeyboardControlsTestFixtures.EXPECTED_GETTER_READS);
        controls.dispose();
    });
});

test("'KeyboardControls' should reject explicit null options rather than using defaults", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const fields = Object.keys(KEYBOARD_CONTROLS_EXPECTED_OPTIONS);

        // Act & Assert
        for (const field of fields) {
            assert.throws(
                () => KeyboardControlsTestFixtures.createControls(env, { [field]: null }),
                { name: /^(TypeError|RangeError)$/ }
            );
        }
    });
});

test("'KeyboardControls' should validate numeric ranges and preserve exact validation messages", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera             = new Camera();
        const target             = new Object3D();
        const element            = env.createElement();
        const invalidPositive    = KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.POSITIVE;
        const invalidNonNegative = KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.NON_NEGATIVE;

        // Act & Assert
        for (const field of invalidPositive) {
            const options = { [field]: KeyboardControlsTestFixtures.ZERO };
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.POSITIVE('KeyboardControls', field);

            assert.throws(
                () => new KeyboardControls(camera, target, element, options),
                { name: 'RangeError', message }
            );
        }

        for (const field of invalidNonNegative) {
            const options = { [field]: KeyboardControlsTestFixtures.NEGATIVE_VALUE };
            const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.NON_NEGATIVE('KeyboardControls', field);

            assert.throws(
                () => new KeyboardControls(camera, target, element, options),
                { name: 'RangeError', message }
            );
        }

        const invalidOptions = KeyboardControlsTestFixtures.INVALID_POLAR_OPTIONS;

        assert.throws(() => new KeyboardControls(camera, target, element, invalidOptions), {
            name    : 'RangeError',
            message : KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.POLAR_RANGE('KeyboardControls')
        });
    });
});

test("'KeyboardControls' should accept zero bobbing mode and valid zero-valued options", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const expectedIsMoving = true;
        const camera           = new Camera();
        const target           = new Object3D();
        const element          = env.createElement();
        const options          = KeyboardControlsTestFixtures.ZERO_OPTIONS;
        const config           = { bobbingMode: KeyboardControlsTestFixtures.ZERO_BOBBING_MODE };
        camera.mode            = KeyboardControlsTestFixtures.ZERO_BOBBING_MODE;

        // Act
        const controls = new TestKeyboardControls(camera, target, element, options, config);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(controls.lastMovement.isMoving, expectedIsMoving);
        assert.equal(controls.lastCameraState.polarRadians, KeyboardControlsTestFixtures.MAXIMUM_POLAR_RADIANS);
        assert.equal(controls.lastCameraState.bobbingOffset, KeyboardControlsTestFixtures.ZERO);
        controls.dispose();
    });
});

test("'KeyboardControls' should normalize diagonal movement and keep opposing keys balanced", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);
        const expectedDistance     = KeyboardControlsTestFixtures.EXPECTED_DIAGONAL_DISTANCE;

        // Act & Assert
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.RIGHT);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        KeyboardControlsTestFixtures.assertNear(Math.hypot(target.position.x, target.position.z), expectedDistance);
        assert.equal(controls.lastMovement.isMoving, true);

        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.BACKWARD);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.LEFT);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        assert.equal(controls.lastMovement.isMoving, false);
        assert.equal(controls.lastMovement.moveX, KeyboardControlsTestFixtures.ZERO);
        assert.equal(controls.lastMovement.moveZ, KeyboardControlsTestFixtures.ZERO);
        controls.dispose();
    });
});

test("'KeyboardControls' should apply walking, running and release movement correctly", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        const down = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        const walkZ = target.position.z;
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.RUN);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        const runZ = target.position.z - walkZ;
        const up   = KeyboardControlsTestFixtures.release(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        // Assert
        assert.equal(walkZ, KeyboardControlsTestFixtures.EXPECTED_WALK);
        assert.equal(runZ, KeyboardControlsTestFixtures.EXPECTED_RUN);
        assert.equal(down.defaultPrevented, true);
        assert.equal(up.defaultPrevented, true);
        assert.equal(controls.lastMovement.isMoving, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should map keyboard event key when code is missing or unknown", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        const missingCode = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.MISSING_CODE);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        assert.equal(controls.lastMovement.isMoving, true);

        KeyboardControlsTestFixtures.release(env.window, KEYBOARD_CONTROLS_TEST_KEYS.MISSING_CODE);
        const unknownCode = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.UNKNOWN_CODE);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        assert.equal(controls.lastMovement.isMoving, true);
        assert.equal(controls.lastMovement.moveX > KeyboardControlsTestFixtures.ZERO, true);
        assert.equal(missingCode.defaultPrevented, true);
        assert.equal(unknownCode.defaultPrevented, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should map keyboard event code before contradictory key value", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.CONTRADICTORY);

        // Act
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(controls.lastMovement.moveX < KeyboardControlsTestFixtures.ZERO, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should support old spacebar key names and ignore unknown keys", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        const unknown    = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.UNKNOWN);
        const incomplete = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.EMPTY);
        const legacy     = KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.LEGACY_JUMP);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(unknown.defaultPrevented, false);
        assert.equal(incomplete.defaultPrevented, false);
        assert.equal(legacy.defaultPrevented, true);

        KeyboardControlsTestFixtures.assertNear(target.position.y, KeyboardControlsTestFixtures.EXPECTED_JUMP_HEIGHT);
        controls.dispose();
    });
});

test("'KeyboardControls' should not intercept keys inside editable inputs", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        for (const tagName of KeyboardControlsTestFixtures.EDITABLE_TAGS) {
            const editable   = env.createElement();
            editable.tagName = tagName;

            const down = KeyboardControlsTestFixtures.press(
                env.window,
                KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
                { target: editable }
            );

            const up = KeyboardControlsTestFixtures.release(
                env.window,
                KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
                { target: editable }
            );

            assert.equal(down.defaultPrevented, false);
            assert.equal(up.defaultPrevented, false);
        }

        const contentEditable = env.createElement();
        contentEditable.isContentEditable = true;

        const contentEvent = KeyboardControlsTestFixtures.press(
            env.window,
            KEYBOARD_CONTROLS_TEST_KEYS.JUMP,
            { target: contentEditable }
        );

        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);
        assert.equal(contentEvent.defaultPrevented, false);
        assert.equal(controls.lastMovement.isMoving, false);
        assert.equal(target.position.y, KeyboardControlsTestFixtures.GROUND_HEIGHT);
        controls.dispose();
    });
});

test("'KeyboardControls' should release held movement when focus moves into an input", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const input        = env.createElement();

        // Act
        input.tagName = KEYBOARD_CONTROLS_TEST_DOM.INPUT_TAG;
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);

        const keyup = KeyboardControlsTestFixtures.release(
            env.window,
            KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
            { target: input }
        );

        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(controls.lastMovement.isMoving, false);
        assert.equal(keyup.defaultPrevented, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should preserve browser shortcuts with Ctrl, Meta and Alt", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        for (const modifier of KeyboardControlsTestFixtures.MODIFIER_KEYS) {
            const down = KeyboardControlsTestFixtures.press(
                env.window,
                KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
                { [modifier]: true }
            );

            const up   = KeyboardControlsTestFixtures.release(
                env.window,
                KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
                { [modifier]: true }
            );

            assert.equal(down.defaultPrevented, false);
            assert.equal(up.defaultPrevented, false);
        }

        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        assert.equal(controls.lastMovement.isMoving, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should handle all pointer directions and clamp polar angle", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(
            env,
            KeyboardControlsTestFixtures.POINTER_OPTIONS
        );

        // Act & Assert
        const down  = KeyboardControlsTestFixtures.startPointerDrag(element);
        const first = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.POINTER_RIGHT_DOWN
        );

        controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS);
        assert.equal(controls.lastCameraState.polarRadians, -KeyboardControlsTestFixtures.POINTER_POLAR_LIMIT);

        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.azimuthRadians,
            KeyboardControlsTestFixtures.EXPECTED_POINTER_AZIMUTH
        );

        env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.POINTER_LEFT_UP
        );

        controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS);
        assert.equal(controls.lastCameraState.polarRadians, KeyboardControlsTestFixtures.POINTER_POLAR_LIMIT);
        assert.equal(down.defaultPrevented, true);
        assert.equal(first.defaultPrevented, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should ignore non-primary pointer and unrelated pointer events", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        const otherButton = element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_DOWN, {
            ...KeyboardControlsTestFixtures.POINTER_DOWN,
            button: KEYBOARD_CONTROLS_TEST_DOM.SECONDARY_BUTTON
        });

        const withoutCapture = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.POINTER_WITHOUT_CAPTURE
        );

        const unrelatedUp = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_UP,
            { pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID }
        );

        const primary   = KeyboardControlsTestFixtures.startPointerDrag(element);
        const duplicate = element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_DOWN, {
            ...KeyboardControlsTestFixtures.POINTER_DOWN,
            pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID
        });

        const unrelatedMove  = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.UNRELATED_POINTER
        );

        // Assert
        assert.equal(otherButton.defaultPrevented, false);
        assert.equal(withoutCapture.defaultPrevented, false);
        assert.equal(unrelatedUp.defaultPrevented, false);
        assert.equal(primary.defaultPrevented, true);
        assert.equal(duplicate.defaultPrevented, false);
        assert.equal(unrelatedMove.defaultPrevented, false);
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), true);
        controls.dispose();
    });
});

test("'KeyboardControls' should release pointer capture on pointerup, pointercancel and lostpointercapture", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        for (const type of KeyboardControlsTestFixtures.POINTER_END_EVENTS) {
            KeyboardControlsTestFixtures.startPointerDrag(element);
            const end = env.window.dispatch(type, { pointerId: KeyboardControlsTestFixtures.POINTER_ID });
            assert.equal(end.defaultPrevented, true);
            assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);
        }

        KeyboardControlsTestFixtures.startPointerDrag(element);
        element.losePointerCapture(KeyboardControlsTestFixtures.POINTER_ID);
        const restart = KeyboardControlsTestFixtures.startPointerDrag(element);

        assert.equal(restart.defaultPrevented, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should release pointer capture on disable and window blur", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        KeyboardControlsTestFixtures.startPointerDrag(element);

        // Act & Assert
        env.window.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.WINDOW_BLUR);
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);

        const restarted = KeyboardControlsTestFixtures.startPointerDrag(element);
        assert.equal(restarted.defaultPrevented, true);

        controls.setEnabled(false);
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);
        assert.equal(
            env.window.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN),
            KEYBOARD_CONTROLS_TEST_DOM.NO_LISTENERS
        );

        controls.setEnabled(true);
        assert.equal(
            env.window.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN),
            KeyboardControlsTestFixtures.EXPECTED_LISTENER_COUNT
        );

        controls.dispose();
    });
});

test("'KeyboardControls' should ignore invalid pointer coordinates and recover after failed pointerdown", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        KeyboardControlsTestFixtures.startPointerDrag(element, {
            ...KeyboardControlsTestFixtures.POINTER_DOWN,
            clientX: Number.NaN
        });

        // Act & Assert
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);
        assert.throws(
            () => element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_DOWN, {
                ...KeyboardControlsTestFixtures.POINTER_DOWN,
                pointerId: KeyboardControlsTestFixtures.INVALID_POINTER_ID
            }),
            RangeError
        );

        KeyboardControlsTestFixtures.startPointerDrag(element);

        const badMove = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.INVALID_POINTER_MOVE
        );

        assert.equal(badMove.defaultPrevented, false);

        const validMove = env.window.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
            KeyboardControlsTestFixtures.VALID_POINTER_MOVE
        );

        assert.equal(validMove.defaultPrevented, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should ignore unrelated lostpointercapture and release active capture on disposal", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        KeyboardControlsTestFixtures.startPointerDrag(element);

        // Act
        element.dispatch(
            KEYBOARD_CONTROLS_TEST_EVENTS.LOST_POINTER_CAPTURE,
            { pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID }
        );

        // Assert
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), true);
        controls.dispose();

        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);
        assert.equal(
            env.window.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_CANCEL),
            KEYBOARD_CONTROLS_TEST_DOM.NO_LISTENERS
        );

        assert.equal(
            element.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.LOST_POINTER_CAPTURE),
            KEYBOARD_CONTROLS_TEST_DOM.NO_LISTENERS
        );
    });
});

test("'KeyboardControls' should reset key state on blur and when disabled", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);

        // Act & Assert
        env.window.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.WINDOW_BLUR);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        assert.equal(controls.lastMovement.isMoving, false);

        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.setEnabled(false);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        assert.equal(controls.lastMovement.isMoving, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should preserve the same target physics across active controllers", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target  = new Object3D();
        const element = env.createElement();
        const first   = KeyboardControlsTestFixtures.createControls(env, {}, {}, target, element).controls;
        const second  = KeyboardControlsTestFixtures.createControls(env, {}, {}, target, element).controls;

        // Act
        second.setEnabled(false);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);
        first.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        const initialHeight = target.position.y;
        first.setEnabled(false);
        second.setEnabled(true);
        second.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        const heightAfterSwitch = target.position.y;

        for (
            let index = KeyboardControlsTestFixtures.ZERO;
            index < KeyboardControlsTestFixtures.LANDING_FRAME_COUNT;
            index += KeyboardControlsTestFixtures.FRAME_INDEX_INCREMENT
        ) {
            second.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        }

        // Assert
        assert.equal(initialHeight > KeyboardControlsTestFixtures.GROUND_HEIGHT, true);
        assert.equal(heightAfterSwitch > initialHeight, true);

        KeyboardControlsTestFixtures.assertNear(target.position.y, KeyboardControlsTestFixtures.GROUND_HEIGHT);
        first.dispose();
        second.dispose();
    });
});

test("'KeyboardControls' should start falling from an initially elevated target", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target = new Object3D();

        // Act
        target.position.y  = KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT;
        const { controls } = KeyboardControlsTestFixtures.createControls(env, {}, {}, target);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(target.position.y < KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should preserve shared motion state when one controller is disposed", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target = new Object3D();
        const first  = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;
        const second = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;

        // Act
        first.setEnabled(false);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);
        second.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        const height = target.position.y;
        second.dispose();
        first.setEnabled(true);
        first.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(target.position.y > height, true);
        first.dispose();
    });
});

test("'KeyboardControls' should create a separate physics state when its target changes", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const previous     = new Object3D();
        const next         = new Object3D();
        const { controls } = KeyboardControlsTestFixtures.createControls(env, {}, {}, previous);
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);

        // Act
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        KeyboardControlsTestFixtures.release(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);
        controls.setTarget(next);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        const nextHeight = next.position.y;
        controls.setTarget(next);
        controls.dispose();

        // Assert
        assert.equal(previous.position.y > KeyboardControlsTestFixtures.GROUND_HEIGHT, true);
        assert.equal(nextHeight, KeyboardControlsTestFixtures.GROUND_HEIGHT);
    });
});

test("'KeyboardControls' should restore touch-action after the last controller is disposed", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const element = env.createElement();
        element.style.touchAction = KEYBOARD_CONTROLS_TEST_DOM.CUSTOM_TOUCH_ACTION;

        const first = KeyboardControlsTestFixtures.createControls(
            env,
            {},
            {},
            new Object3D(),
            element
        ).controls;

        const second = KeyboardControlsTestFixtures.createControls(
            env,
            {},
            {},
            new Object3D(),
            element
        ).controls;

        // Act
        first.dispose();

        // Assert
        assert.equal(element.style.touchAction, KEYBOARD_CONTROLS_TEST_DOM.DISABLED_TOUCH_ACTION);
        second.dispose();
        assert.equal(element.style.touchAction, KEYBOARD_CONTROLS_TEST_DOM.CUSTOM_TOUCH_ACTION);
    });
});

test("'KeyboardControls' should make dispose idempotent and prevent reuse after disposal", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, camera, target, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        controls.dispose();
        controls.dispose();

        // Assert
        assert.equal(element.style.touchAction, KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TOUCH_ACTION);

        const message = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.DISPOSED('KeyboardControls');
        assert.throws(() => controls.setEnabled(true), { message });
        assert.throws(() => controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS), Error);
        assert.throws(() => controls.setCamera(camera), Error);
        assert.throws(() => controls.setTarget(target), Error);
    });
});

test("'KeyboardControls' should validate update delta and accept a zero frame", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        for (const value of KeyboardControlsTestFixtures.INVALID_DELTA_VALUES) {
            assert.throws(() => controls.update(value), TypeError);
        }

        assert.throws(() => controls.update(KeyboardControlsTestFixtures.NEGATIVE_FRAME_SECONDS), RangeError);
        controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS);

        assert.equal(controls.lastMovement.speed, KeyboardControlsTestFixtures.ZERO);
        controls.dispose();
    });
});

test("'KeyboardControls' should reject a movement delta that overflows to infinity", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        assert.throws(() => controls.update(Number.MAX_VALUE), RangeError);
        controls.dispose();
    });
});

test("'KeyboardControls' should validate enabled flag and preserve unchanged state", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        assert.throws(() => controls.setEnabled(KeyboardControlsTestFixtures.INVALID_ENABLED_VALUE), TypeError);

        controls.setEnabled(true);
        assert.equal(
            env.window.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN),
            KeyboardControlsTestFixtures.EXPECTED_LISTENER_COUNT
        );

        controls.setEnabled(false);
        controls.setEnabled(false);

        assert.equal(
            env.window.listenerCount(KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN),
            KEYBOARD_CONTROLS_TEST_DOM.NO_LISTENERS
        );

        controls.dispose();
    });
});

test("'KeyboardControls' should validate setCamera and setTarget and forward replacements to the subclass", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const camera       = new Camera();
        const target       = new Object3D();

        // Act & Assert
        assert.throws(() => controls.setCamera(null), TypeError);
        assert.throws(() => controls.setTarget(null), TypeError);
        controls.setCamera(camera);
        controls.setTarget(target);
        controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS);

        assert.equal(controls.lastCamera, camera);
        assert.equal(controls.lastTarget, target);
        assert.equal(controls.lastRotation.target, target);
        assert.equal(controls.lastRotation.movement, controls.lastMovement);
        controls.dispose();
    });
});

test("'KeyboardControls' should validate base target rotation and abstract camera transform", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera   = new Camera();
        const target   = new Object3D();
        const element  = env.createElement();
        const controls = new KeyboardControls(camera, target, element);
        const movement = KeyboardControlsTestFixtures.MOVEMENT_DATA;
        const state    = KeyboardControlsTestFixtures.CAMERA_STATE;

        // Act & Assert
        assert.throws(
            () => controls.updateTargetRotation(null, movement, KeyboardControlsTestFixtures.ZERO),
            TypeError
        );

        assert.throws(() => controls.updateTargetRotation(target, null, KeyboardControlsTestFixtures.ZERO), TypeError);
        assert.throws(() => controls.updateTargetRotation(target, movement, Number.POSITIVE_INFINITY), TypeError);
        controls.updateTargetRotation(target, movement, KeyboardControlsTestFixtures.ZERO);

        assert.throws(() => controls.applyCameraTransform(null, state, camera, target), TypeError);
        assert.throws(() => controls.applyCameraTransform(movement, null, camera, target), TypeError);
        assert.throws(() => controls.applyCameraTransform(movement, state, null, target), TypeError);
        assert.throws(() => controls.applyCameraTransform(movement, state, camera, null), TypeError);
        assert.throws(() => controls.applyCameraTransform(movement, state, camera, target), /must be implemented/);

        assert.throws(() => controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS), /must be implemented/);
        controls.dispose();
    });
});

test("'KeyboardControls' should validate movement data and finite movement components", () => {
    // Arrange
    const valid             = KeyboardControlsTestFixtures.MOVEMENT_DATA;
    const invalidContainers = KeyboardControlsTestFixtures.INVALID_DATA_CONTAINERS;

    // Act & Assert
    for (const container of invalidContainers) {
        assert.throws(() => KeyboardControls.assertMovementData(container), TypeError);
    }

    for (const field of KeyboardControlsTestFixtures.MOVEMENT_FIELDS) {
        for (const value of KeyboardControlsTestFixtures.INVALID_COMPONENTS) {
            assert.throws(() => KeyboardControls.assertMovementData({ ...valid, [field]: value }), TypeError);
        }
    }

    const invalidMovement = {
        ...valid,
        isMoving : KeyboardControlsTestFixtures.INVALID_MOVEMENT_FLAG
    };

    assert.throws(() => KeyboardControls.assertMovementData(invalidMovement), TypeError);
    assert.doesNotThrow(() => KeyboardControls.assertMovementData(valid));
});

test("'KeyboardControls' should validate camera state and finite camera components", () => {
    // Arrange
    const valid             = KeyboardControlsTestFixtures.CAMERA_STATE;
    const invalidContainers = KeyboardControlsTestFixtures.INVALID_DATA_CONTAINERS;

    // Act & Assert
    for (const container of invalidContainers) {
        assert.throws(() => KeyboardControls.assertCameraState(container), TypeError);
    }

    for (const field of KeyboardControlsTestFixtures.CAMERA_STATE_FIELDS) {
        for (const value of KeyboardControlsTestFixtures.INVALID_COMPONENTS) {
            assert.throws(() => KeyboardControls.assertCameraState({ ...valid, [field]: value }), TypeError);
        }
    }

    assert.doesNotThrow(() => KeyboardControls.assertCameraState(valid));
});

test("'KeyboardControls' should preserve meaningful errors when called by derived classes without context", () => {
    // Arrange
    const invalidMovement         = { ...KeyboardControlsTestFixtures.MOVEMENT_DATA, moveX: Number.NaN };
    const invalidState            = { ...KeyboardControlsTestFixtures.CAMERA_STATE, bobbingOffset: Number.NaN };
    const errors                  = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
    const expectedMovementMessage = errors.MOVEMENT_COMPONENTS('KeyboardControls.assertMovementData');
    const expectedCameraMessage   = errors.CAMERA_STATE_BOBBING('KeyboardControls.assertCameraState');

    // Act & Assert
    assert.throws(() => KeyboardControls.assertMovementData(invalidMovement), { message: expectedMovementMessage });
    assert.throws(() => KeyboardControls.assertCameraState(invalidState), { message: expectedCameraMessage });
});

test("'KeyboardControls' should reject malformed input events", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        assert.throws(
            () => element.dispatchRaw(KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_DOWN, null),
            TypeError
        );

        for (const type of KeyboardControlsTestFixtures.WINDOW_INPUT_EVENTS) {
            assert.throws(() => env.window.dispatchRaw(type, null), TypeError);
        }

        controls.dispose();
    });
});

test("'KeyboardControls' should exercise every keyboard action without depending on layout", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const cases        = KeyboardControlsTestFixtures.KEY_CASES;

        // Act & Assert
        for (const input of cases) {
            const down = KeyboardControlsTestFixtures.press(env.window, input);
            const up   = KeyboardControlsTestFixtures.release(env.window, input);
            assert.equal(down.defaultPrevented, true);
            assert.equal(up.defaultPrevented, true);
        }

        controls.update(KeyboardControlsTestFixtures.ZERO_FRAME_SECONDS);
        assert.equal(controls.lastMovement.isMoving, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should exercise all fallback key values", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        for (const key of KeyboardControlsTestFixtures.FALLBACK_KEYS) {
            const input = { key };
            const down  = KeyboardControlsTestFixtures.press(env.window, input);
            const up    = KeyboardControlsTestFixtures.release(env.window, input);
            assert.equal(down.defaultPrevented, true);
            assert.equal(up.defaultPrevented, true);
        }

        controls.dispose();
    });
});

test("'KeyboardControls' should update camera bobbing with walking and running frequencies", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera  = new Camera();
        const target  = new Object3D();
        const element = env.createElement();

        // Act & Assert
        camera.mode = KeyboardControlsTestFixtures.ACTIVE_BOBBING_MODE;

        const controls = new TestKeyboardControls(
            camera,
            target,
            element,
            KeyboardControlsTestFixtures.BOBBING_OPTIONS,
            { bobbingMode: KeyboardControlsTestFixtures.ACTIVE_BOBBING_MODE }
        );

        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.bobbingOffset,
            KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_OFFSET
        );

        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.bobbingPitch,
            KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_PITCH
        );

        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.RUN);
        controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.bobbingOffset,
            KeyboardControlsTestFixtures.EXPECTED_RUN_BOBBING_OFFSET
        );

        KeyboardControlsTestFixtures.release(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);
        assert.equal(controls.lastCameraState.bobbingOffset, KeyboardControlsTestFixtures.ZERO);

        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        camera.mode = KeyboardControlsTestFixtures.INACTIVE_BOBBING_MODE;
        controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);
        assert.equal(controls.lastCameraState.bobbingPitch, KeyboardControlsTestFixtures.ZERO);

        controls.dispose();
    });
});

test("'KeyboardControls' should accept key events without an event target and ignore unknown keyup", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        const down = KeyboardControlsTestFixtures.press(
            env.window,
            KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
            { target: null }
        );

        const unknownUp = KeyboardControlsTestFixtures.release(env.window, KEYBOARD_CONTROLS_TEST_KEYS.UNKNOWN);
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(down.defaultPrevented, true);
        assert.equal(unknownUp.defaultPrevented, false);
        assert.equal(controls.lastMovement.isMoving, true);
        controls.dispose();
    });
});

test("'KeyboardControls' should resume gravity after an external change in target height", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);
        const expectedHeightBelowOriginal = true;

        // Act
        target.position.y = KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT;
        controls.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        // Assert
        assert.equal(
            target.position.y < KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT,
            expectedHeightBelowOriginal
        );

        controls.dispose();
    });
});

test("'KeyboardControls' should suppress the canvas context menu while enabled", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act
        const activeMenu = element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.CONTEXT_MENU);
        controls.setEnabled(false);
        const disabledMenu = element.dispatch(KEYBOARD_CONTROLS_TEST_EVENTS.CONTEXT_MENU);

        // Assert
        assert.equal(activeMenu.defaultPrevented, true);
        assert.equal(disabledMenu.defaultPrevented, false);
        controls.dispose();
    });
});

test("'KeyboardControls' should discard shared movement state when the last controller is disposed", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target = new Object3D();
        const first  = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);

        // Act
        first.update(KeyboardControlsTestFixtures.FRAME_SECONDS);
        first.dispose();

        target.position.y = KeyboardControlsTestFixtures.GROUND_HEIGHT;

        const second = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.JUMP);
        second.update(KeyboardControlsTestFixtures.FRAME_SECONDS);

        const actualHeight   = target.position.y;
        const expectedHeight = KeyboardControlsTestFixtures.EXPECTED_JUMP_HEIGHT;

        // Assert
        KeyboardControlsTestFixtures.assertNear(actualHeight, expectedHeight);
        second.dispose();
    });
});

test("'KeyboardControls' should enable bobbing when the configured camera mode is zero", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const element = env.createElement();
        const options = KeyboardControlsTestFixtures.BOBBING_OPTIONS;
        const config  = { bobbingMode: KeyboardControlsTestFixtures.ZERO_BOBBING_MODE };
        const target  = new Object3D();
        const camera  = new Camera();
        camera.mode   = KeyboardControlsTestFixtures.ZERO_BOBBING_MODE;

        const controls = new TestKeyboardControls(camera, target, element, options, config);

        // Act
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

        // Assert
        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.bobbingOffset,
            KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_OFFSET
        );

        KeyboardControlsTestFixtures.assertNear(
            controls.lastCameraState.bobbingPitch,
            KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_PITCH
        );

        controls.dispose();
    });
});

test("'KeyboardControls' should copy configuration values without mutating caller options", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const options              = Object.assign(Object.create(null), KeyboardControlsTestFixtures.CAMERA_OPTIONS);
        const expectedDistance     = KeyboardControlsTestFixtures.EXPECTED_WALK;
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env, options);

        // Act
        options.moveSpeed = KeyboardControlsTestFixtures.RUN_MULTIPLIER;
        KeyboardControlsTestFixtures.press(env.window, KEYBOARD_CONTROLS_TEST_KEYS.FORWARD);
        controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

        // Assert
        KeyboardControlsTestFixtures.assertNear(target.position.z, expectedDistance);
        assert.equal(options.moveSpeed, KeyboardControlsTestFixtures.RUN_MULTIPLIER);
        controls.dispose();
    });
});
