import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { KeyboardControls }               from '../../../core/controls/keyboard-controls.js';
import { Camera }                         from '../../../core/scene/camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { ControlsTestFixtures }           from '../../helpers/controls-test-fixtures.mjs';
import { TestAssertions }                 from '../../helpers/test-assertions.mjs';
import { TestConstants }                  from '../../helpers/test-constants.js';
import * as MathTestConstants             from '../../test-constants/math.js';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';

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

class DelegatingControls extends KeyboardControls {
    steps = [];

    updateTargetRotation(target, movement, azimuthRadians) {
        this.steps.push(KeyboardControlsTestFixtures.ROTATION_STEP);
        super.updateTargetRotation(target, movement, azimuthRadians);
    }

    applyCameraTransform(movement, cameraState, camera, target) {
        this.steps.push(KeyboardControlsTestFixtures.TRANSFORM_STEP);
        super.applyCameraTransform(movement, cameraState, camera, target);
    }
}

class KeyboardControlsTestFixtures {
    static ZERO                    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO;
    static NEGATIVE_VALUE          = -1;
    static WALK_SECONDS            = 0.5;
    static NEGATIVE_FRAME_SECONDS  = -1;
    static MOVE_SPEED              = 4;
    static REPLACEMENT_MOVE_SPEED  = 2;
    static RUN_MULTIPLIER          = 2;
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

    static EXPECTED_GETTER_READS      = 1;
    static EXPECTED_DEFAULT_WALK_Z    = -1.5;
    static EXPECTED_DIAGONAL_DISTANCE = 2;
    static EXPECTED_WALK              = -2;
    static EXPECTED_RUN               = -4;

    static GROUND_HEIGHT          = 0;
    static ELEVATED_TARGET_HEIGHT = 2;
    static LANDING_FRAME_COUNT    = 15;
    static FRAME_INDEX_INCREMENT  = 1;

    static MAXIMUM_POLAR_RADIANS    = 1;
    static MINIMUM_POLAR_RADIANS    = -1;
    static OUTSIDE_POLAR_RADIANS    = 10;
    static POINTER_POLAR_LIMIT      = 0.05;
    static MINIMUM_POINTER_POLAR    = -this.POINTER_POLAR_LIMIT;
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

    static EXPECTED_WALK_BOBBING_OFFSET = 0.0958851077208406;
    static EXPECTED_WALK_BOBBING_PITCH  = 0.0479425538604203;
    static EXPECTED_RUN_BOBBING_OFFSET  = 0.3989979946416218;

    static OVERFLOW_FRAME_SECONDS = Number.MAX_VALUE;
    static INVALID_AZIMUTH        = Number.POSITIVE_INFINITY;
    static INVALID_COMPONENT      = Number.NaN;

    static INITIAL_YAW      = 0.75;
    static INITIAL_POSITION = Object.freeze([1, 2, 3]);
    static INITIAL_ROTATION = Object.freeze([0.25, 0.5, -0.5]);

    static ROTATION_STEP  = 'updateTargetRotation';
    static TRANSFORM_STEP = 'applyCameraTransform';
    static EXPECTED_STEPS = Object.freeze([this.ROTATION_STEP, this.TRANSFORM_STEP]);

    static EXPECTED_ABSTRACT_TRANSFORM_MESSAGE = '`KeyboardControls.applyCameraTransform` must be implemented in a derived class.';
    static EXPECTED_POLAR_RANGE_MESSAGE        = '`KeyboardControls` expects `minPolarRadians` to be <= `maxPolarRadians`.';

    static CUSTOM_CONTEXT = Object.freeze({
        name          : 'FirstPersonControls',
        rotation      : '`FirstPersonControls.updateTargetRotation`',
        transform     : '`FirstPersonControls.applyCameraTransform`',
        movementError : 'expects `movement` as an object.',
        angleError    : 'expects `azimuthRadians` as a number.',
        stateError    : 'expects `cameraState` as an object.'
    });

    static EXPECTED_DISPOSED_MESSAGE = '`KeyboardControls` has been disposed.';
    static EXPECTED_MOVEMENT_MESSAGE = '`KeyboardControls.assertMovementData` expects `movement.moveX` and `movement.moveZ` as numbers.';
    static EXPECTED_CAMERA_MESSAGE   = '`KeyboardControls.assertCameraState` expects `cameraState.bobbingOffset` and `cameraState.bobbingPitch` as numbers.';

    static INVALID_ENABLED_VALUE   = 1;
    static INVALID_FINITE          = MathTestConstants.MATH_NON_FINITE_VALUES;
    static INVALID_DATA_CONTAINERS = Object.freeze([null, undefined, Object.freeze([]), false, 1]);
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
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.INPUT_TAG,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.TEXTAREA_TAG,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.SELECT_TAG
    ]);

    static POINTER_END_EVENTS = Object.freeze([
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_UP,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_CANCEL
    ]);

    static WINDOW_INPUT_EVENTS = Object.freeze([
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS.POINTER_MOVE,
        ...this.POINTER_END_EVENTS,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS.KEY_DOWN,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS.KEY_UP
    ]);

    static REPEATED_KEY  = Object.freeze({ repeat: true });
    static FALLBACK_RUN  = Object.freeze({ key: KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN.key });
    static SHIFT_RELEASE = Object.freeze([
        Object.freeze({
            released : KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN,
            held     : KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN_RIGHT
        }),
        Object.freeze({
            released : KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN_RIGHT,
            held     : KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN
        })
    ]);

    static KEY_CASES = Object.freeze([
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.FORWARD,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.BACKWARD,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.LEFT,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RIGHT,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN,
        KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.JUMP
    ]);

    static FALLBACK_KEYS = Object.freeze(Object.values(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_FALLBACK_KEYS));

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
        minPolarRadians : this.MINIMUM_POINTER_POLAR,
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
        button    : KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.PRIMARY_BUTTON,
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

    static INVALID_POINTER_DOWN = Object.freeze({
        ...this.POINTER_DOWN,
        clientX : Number.NaN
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

    static failNextRegistration(target, event) {
        const original = target.addEventListener;
        const failure  = new Error(event);

        target.addEventListener = (type, handler) => {
            if (type === event) {
                target.addEventListener = original;
                throw failure;
            }

            original.call(target, type, handler);
        };

        return failure;
    }

    static startPointerDrag(element, properties = this.POINTER_DOWN) {
        const events = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        return element.dispatch(events.POINTER_DOWN, properties);
    }
}

test("'KeyboardControls' constructor should attach input listeners and preserve public options defaults", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const expectedListenerCount = values.EXPECTED_LISTENER_COUNT;
        const expectedTouchAction   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.DISABLED_TOUCH_ACTION;
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;

        // Act
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            const actualListenerCount = env.window.listenerCount(events.KEY_DOWN);

            // Assert
            assert.equal(actualListenerCount, expectedListenerCount);
            assert.equal(element.style.touchAction, expectedTouchAction);
            assert.equal(element.listenerCount(events.POINTER_DOWN), expectedListenerCount);
            assert.equal(element.listenerCount(events.LOST_POINTER_CAPTURE), expectedListenerCount);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' constructor should reject invalid camera, target, element and options types", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        class OtherCamera extends Camera {}
        const camera         = new Camera();
        const target         = new Object3D();
        const element        = env.createElement();
        const invalidOptions = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.INVALID_OPTIONS;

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

        assert.throws(
            () => new KeyboardControls(camera, target, element, {}, { cameraConstructor: OtherCamera }),
            TypeError
        );
    });
});

test("'KeyboardControls' should reject non-finite values for every numeric option", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const camera  = new Camera();
        const target  = new Object3D();
        const element = env.createElement();
        const fields  = Object.keys(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_OPTIONS);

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
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon           = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const values            = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys              = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const defaults          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_OPTIONS;
        const options           = Object.fromEntries(Object.keys(defaults).map(name => [name, undefined]));
        const frameLength       = KeyboardControlsTestFixtures.WALK_SECONDS;
        const expectedPositionZ = KeyboardControlsTestFixtures.EXPECTED_DEFAULT_WALK_Z;
        let getterReads         = KeyboardControlsTestFixtures.ZERO;

        Object.defineProperty(options, 'moveSpeed', {
            enumerable : true,

            get() {
                getterReads += values.GETTER_READ_INCREMENT;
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

        try {
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(frameLength);
            const actualPositionZ = target.position.z;

            // Assert
            TestAssertions.assertNear(actualPositionZ, expectedPositionZ, epsilon);
            assert.equal(getterReads, KeyboardControlsTestFixtures.EXPECTED_GETTER_READS);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should reject explicit null options rather than using defaults", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const fields = Object.keys(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_OPTIONS);

        // Act & Assert
        for (const field of fields) {
            const options = { [field]: null };

            assert.throws(
                () => KeyboardControlsTestFixtures.createControls(env, options),
                { name: /^(TypeError|RangeError)$/ }
            );
        }
    });
});

test("'KeyboardControls' should validate numeric ranges and preserve exact validation messages", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const camera             = new Camera();
        const target             = new Object3D();
        const element            = env.createElement();
        const invalidOptions     = KeyboardControlsTestFixtures.INVALID_POLAR_OPTIONS;
        const invalidPositive    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.POSITIVE;
        const invalidNonNegative = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.NON_NEGATIVE;

        // Act & Assert
        for (const field of invalidPositive) {
            const options = { [field]: KeyboardControlsTestFixtures.ZERO };
            const message = `\`KeyboardControls\` expects \`${field}\` as a positive number.`;

            assert.throws(
                () => new KeyboardControls(camera, target, element, options),
                { name: 'RangeError', message }
            );
        }

        for (const field of invalidNonNegative) {
            const options = { [field]: KeyboardControlsTestFixtures.NEGATIVE_VALUE };
            const message = `\`KeyboardControls\` expects \`${field}\` as a non-negative number.`;

            assert.throws(
                () => new KeyboardControls(camera, target, element, options),
                { name: 'RangeError', message }
            );
        }

        assert.throws(() => new KeyboardControls(camera, target, element, invalidOptions), {
            name    : 'RangeError',
            message : KeyboardControlsTestFixtures.EXPECTED_POLAR_RANGE_MESSAGE
        });
    });
});

test("'KeyboardControls' should accept zero bobbing mode and valid zero-valued options", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values           = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys             = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const expectedIsMoving = true;
        const element          = env.createElement();
        const options          = KeyboardControlsTestFixtures.ZERO_OPTIONS;
        const config           = { bobbingMode: KeyboardControlsTestFixtures.ZERO_BOBBING_MODE };
        const target           = new Object3D();
        const camera           = new Camera();
        camera.mode            = KeyboardControlsTestFixtures.ZERO_BOBBING_MODE;

        // Act
        const controls = new TestKeyboardControls(camera, target, element, options, config);

        try {
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(controls.lastMovement.isMoving, expectedIsMoving);
            assert.equal(controls.lastCameraState.polarRadians, KeyboardControlsTestFixtures.MAXIMUM_POLAR_RADIANS);
            assert.equal(controls.lastCameraState.bobbingOffset, KeyboardControlsTestFixtures.ZERO);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should normalize diagonal movement and keep opposing keys balanced", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon              = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const keys                 = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);
        const expectedDistance     = KeyboardControlsTestFixtures.EXPECTED_DIAGONAL_DISTANCE;

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            ControlsTestFixtures.press(env.window, keys.RIGHT);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            const distance = Math.hypot(target.position.x, target.position.z);
            const moving   = controls.lastMovement.isMoving;

            ControlsTestFixtures.press(env.window, keys.BACKWARD);
            ControlsTestFixtures.press(env.window, keys.LEFT);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            // Assert
            TestAssertions.assertNear(distance, expectedDistance, epsilon);
            assert.equal(moving, true);
            assert.equal(controls.lastMovement.isMoving, false);
            assert.equal(controls.lastMovement.moveX, KeyboardControlsTestFixtures.ZERO);
            assert.equal(controls.lastMovement.moveZ, KeyboardControlsTestFixtures.ZERO);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should apply walking, running and release movement correctly", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const keys = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const down = ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            const walkZ = target.position.z;
            ControlsTestFixtures.press(env.window, keys.RUN);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            const runZ = target.position.z - walkZ;
            const up   = ControlsTestFixtures.release(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            // Assert
            assert.equal(walkZ, KeyboardControlsTestFixtures.EXPECTED_WALK);
            assert.equal(down.defaultPrevented, true);
            assert.equal(runZ, KeyboardControlsTestFixtures.EXPECTED_RUN);
            assert.equal(up.defaultPrevented, true);
            assert.equal(controls.lastMovement.isMoving, false);
        } finally {
            controls.dispose();
        }
    });
});

for (const { released, held } of KeyboardControlsTestFixtures.SHIFT_RELEASE) {
    test(`'KeyboardControls' should keep running after releasing ${released.code} while ${held.code} is held`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
            const repeat       = KeyboardControlsTestFixtures.REPEATED_KEY;
            const seconds      = KeyboardControlsTestFixtures.WALK_SECONDS;
            const expectedRun  = KeyboardControlsTestFixtures.EXPECTED_RUN;
            const expectedWalk = KeyboardControlsTestFixtures.EXPECTED_WALK;
            const { controls } = KeyboardControlsTestFixtures.createControls(env);

            try {
                // Act
                ControlsTestFixtures.press(env.window, keys.FORWARD);
                ControlsTestFixtures.press(env.window, held);
                ControlsTestFixtures.press(env.window, held, repeat);
                ControlsTestFixtures.press(env.window, released);
                ControlsTestFixtures.release(env.window, released);
                controls.update(seconds);

                const runningZ = controls.lastMovement.moveZ;

                ControlsTestFixtures.release(env.window, held);
                controls.update(seconds);

                const walkingZ = controls.lastMovement.moveZ;

                // Assert
                assert.equal(runningZ, expectedRun);
                assert.equal(walkingZ, expectedWalk);
            } finally {
                controls.dispose();
            }
        });
    });
}

test("'KeyboardControls' should clear both 'Shift' keys on blur and disable", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const events       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const seconds      = KeyboardControlsTestFixtures.WALK_SECONDS;
        const expectedWalk = KeyboardControlsTestFixtures.EXPECTED_WALK;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.RUN);
            ControlsTestFixtures.press(env.window, keys.RUN_RIGHT);
            env.window.dispatch(events.WINDOW_BLUR);

            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(seconds);
            const afterBlur = controls.lastMovement.moveZ;

            ControlsTestFixtures.press(env.window, keys.RUN);
            ControlsTestFixtures.press(env.window, keys.RUN_RIGHT);
            controls.setEnabled(false);
            controls.setEnabled(true);

            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(seconds);
            const afterEnable = controls.lastMovement.moveZ;

            // Assert
            assert.equal(afterBlur, expectedWalk);
            assert.equal(afterEnable, expectedWalk);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should stop running when only one 'Shift' event has a physical code", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const fallback     = KeyboardControlsTestFixtures.FALLBACK_RUN;
        const physical     = { code: keys.RUN_RIGHT.code };
        const seconds      = KeyboardControlsTestFixtures.WALK_SECONDS;
        const expectedWalk = KeyboardControlsTestFixtures.EXPECTED_WALK;
        const expectedRun  = KeyboardControlsTestFixtures.EXPECTED_RUN;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            ControlsTestFixtures.press(env.window, physical);
            controls.update(seconds);
            const runningZ = controls.lastMovement.moveZ;

            ControlsTestFixtures.release(env.window, fallback);
            controls.update(seconds);
            const afterFallback = controls.lastMovement.moveZ;

            ControlsTestFixtures.press(env.window, fallback);
            ControlsTestFixtures.release(env.window, physical);
            controls.update(seconds);
            const afterPhysical = controls.lastMovement.moveZ;

            // Assert
            assert.equal(runningZ, expectedRun);
            assert.equal(afterFallback, expectedWalk);
            assert.equal(afterPhysical, expectedWalk);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should start and stop running with a 'Shift' key without a physical code", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const shift        = KeyboardControlsTestFixtures.FALLBACK_RUN;
        const seconds      = KeyboardControlsTestFixtures.WALK_SECONDS;
        const expectedRun  = KeyboardControlsTestFixtures.EXPECTED_RUN;
        const expectedWalk = KeyboardControlsTestFixtures.EXPECTED_WALK;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            ControlsTestFixtures.press(env.window, shift);
            controls.update(seconds);
            const runningZ = controls.lastMovement.moveZ;

            ControlsTestFixtures.release(env.window, shift);
            controls.update(seconds);
            const walkingZ = controls.lastMovement.moveZ;

            // Assert
            assert.equal(runningZ, expectedRun);
            assert.equal(walkingZ, expectedWalk);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should map keyboard event key when code is missing or unknown", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const missingCode = ControlsTestFixtures.press(env.window, keys.MISSING_CODE);
            controls.update(values.FRAME_SECONDS);

            const movingWithMissingCode = controls.lastMovement.isMoving;
            ControlsTestFixtures.release(env.window, keys.MISSING_CODE);

            const unknownCode = ControlsTestFixtures.press(env.window, keys.UNKNOWN_CODE);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(movingWithMissingCode, true);
            assert.equal(missingCode.defaultPrevented, true);
            assert.equal(controls.lastMovement.isMoving, true);
            assert.equal(controls.lastMovement.moveX > KeyboardControlsTestFixtures.ZERO, true);
            assert.equal(unknownCode.defaultPrevented, true);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should map keyboard event code before contradictory key value", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.CONTRADICTORY);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(controls.lastMovement.moveX < KeyboardControlsTestFixtures.ZERO, true);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should support old spacebar key names and ignore unknown keys", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon              = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const values               = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys                 = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const unknown    = ControlsTestFixtures.press(env.window, keys.UNKNOWN);
            const incomplete = ControlsTestFixtures.press(env.window, keys.EMPTY);
            const legacy     = ControlsTestFixtures.press(env.window, keys.LEGACY_JUMP);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(unknown.defaultPrevented, false);
            assert.equal(incomplete.defaultPrevented, false);
            assert.equal(legacy.defaultPrevented, true);
            TestAssertions.assertNear(target.position.y, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_JUMP.FIRST_HEIGHT, epsilon);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should not intercept keys inside editable inputs", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const keys                 = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        try {
            for (const tagName of KeyboardControlsTestFixtures.EDITABLE_TAGS) {
                const editable   = env.createElement();
                editable.tagName = tagName;

                const down = ControlsTestFixtures.press(env.window, keys.FORWARD, { target: editable });
                const up   = ControlsTestFixtures.release(env.window, keys.FORWARD, { target: editable });
                assert.equal(down.defaultPrevented, false);
                assert.equal(up.defaultPrevented, false);
            }

            const contentEditable             = env.createElement();
            contentEditable.isContentEditable = true;

            const contentEvent = ControlsTestFixtures.press(env.window, keys.JUMP, { target: contentEditable });
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            assert.equal(contentEvent.defaultPrevented, false);
            assert.equal(controls.lastMovement.isMoving, false);
            assert.equal(target.position.y, KeyboardControlsTestFixtures.GROUND_HEIGHT);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should release held movement when focus moves into an input", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const dom          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const input        = env.createElement();
        input.tagName      = dom.INPUT_TAG;

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);

            const keyup = ControlsTestFixtures.release(
                env.window,
                keys.FORWARD,
                { target: input }
            );

            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(controls.lastMovement.isMoving, false);
            assert.equal(keyup.defaultPrevented, false);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should preserve browser shortcuts with Ctrl, Meta and Alt", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        try {
            for (const modifier of KeyboardControlsTestFixtures.MODIFIER_KEYS) {
                const down = ControlsTestFixtures.press(env.window, keys.FORWARD, { [modifier]: true });
                const up   = ControlsTestFixtures.release(env.window, keys.FORWARD, { [modifier]: true });
                assert.equal(down.defaultPrevented, false);
                assert.equal(up.defaultPrevented, false);
            }

            controls.update(values.FRAME_SECONDS);
            assert.equal(controls.lastMovement.isMoving, false);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should handle all pointer directions and clamp polar angle", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const values  = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const events  = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;

        const { controls, element } = KeyboardControlsTestFixtures.createControls(
            env,
            KeyboardControlsTestFixtures.POINTER_OPTIONS
        );

        try {
            // Act
            const down  = KeyboardControlsTestFixtures.startPointerDrag(element);
            const first = env.window.dispatch(
                events.POINTER_MOVE,
                KeyboardControlsTestFixtures.POINTER_RIGHT_DOWN
            );

            controls.update(values.ZERO_FRAME_SECONDS);

            const firstPolar   = controls.lastCameraState.polarRadians;
            const firstAzimuth = controls.lastCameraState.azimuthRadians;

            env.window.dispatch(
                events.POINTER_MOVE,
                KeyboardControlsTestFixtures.POINTER_LEFT_UP
            );

            controls.update(values.ZERO_FRAME_SECONDS);
            const secondPolar = controls.lastCameraState.polarRadians;

            // Assert
            assert.equal(firstPolar, KeyboardControlsTestFixtures.MINIMUM_POINTER_POLAR);
            TestAssertions.assertNear(firstAzimuth, KeyboardControlsTestFixtures.EXPECTED_POINTER_AZIMUTH, epsilon);
            assert.equal(down.defaultPrevented, true);
            assert.equal(first.defaultPrevented, true);
            assert.equal(secondPolar, KeyboardControlsTestFixtures.POINTER_POLAR_LIMIT);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should ignore non-primary pointer and unrelated pointer events", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom                   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const otherButton = element.dispatch(events.POINTER_DOWN, {
                ...KeyboardControlsTestFixtures.POINTER_DOWN,
                button: dom.SECONDARY_BUTTON
            });

            const withoutCapture = env.window.dispatch(
                events.POINTER_MOVE,
                KeyboardControlsTestFixtures.POINTER_WITHOUT_CAPTURE
            );

            const unrelatedUp = env.window.dispatch(
                events.POINTER_UP,
                { pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID }
            );

            const primary   = KeyboardControlsTestFixtures.startPointerDrag(element);
            const duplicate = element.dispatch(events.POINTER_DOWN, {
                ...KeyboardControlsTestFixtures.POINTER_DOWN,
                pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID
            });

            const unrelatedMove = env.window.dispatch(
                events.POINTER_MOVE,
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
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should release pointer capture on pointerup, pointercancel and lostpointercapture", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        try {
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
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should release pointer capture on disable and window blur", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom                   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        const pointerId             = KeyboardControlsTestFixtures.POINTER_ID;

        try {
            // Act
            KeyboardControlsTestFixtures.startPointerDrag(element);
            env.window.dispatch(events.WINDOW_BLUR);

            const capturedAfterBlur = element.hasPointerCapture(pointerId);
            const restarted         = KeyboardControlsTestFixtures.startPointerDrag(element);
            const prevented         = restarted.defaultPrevented;
            controls.setEnabled(false);

            const capturedAfterDisable = element.hasPointerCapture(pointerId);
            const disabledCount        = env.window.listenerCount(events.KEY_DOWN);
            controls.setEnabled(true);

            const enabledCount = env.window.listenerCount(events.KEY_DOWN);

            // Assert
            assert.equal(capturedAfterBlur, false);
            assert.equal(prevented, true);
            assert.equal(capturedAfterDisable, false);
            assert.equal(disabledCount, dom.NO_LISTENERS);
            assert.equal(enabledCount, values.EXPECTED_LISTENER_COUNT);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should ignore invalid pointer coordinates and recover after failed pointerdown", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act & Assert
            KeyboardControlsTestFixtures.startPointerDrag(element, KeyboardControlsTestFixtures.INVALID_POINTER_DOWN);
            assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);

            assert.throws(
                () => element.dispatch(events.POINTER_DOWN, {
                    ...KeyboardControlsTestFixtures.POINTER_DOWN,
                    pointerId: KeyboardControlsTestFixtures.INVALID_POINTER_ID
                }),
                RangeError
            );

            KeyboardControlsTestFixtures.startPointerDrag(element);

            const badMove = env.window.dispatch(
                events.POINTER_MOVE,
                KeyboardControlsTestFixtures.INVALID_POINTER_MOVE
            );

            const validMove = env.window.dispatch(
                events.POINTER_MOVE,
                KeyboardControlsTestFixtures.VALID_POINTER_MOVE
            );

            assert.equal(badMove.defaultPrevented, false);
            assert.equal(validMove.defaultPrevented, true);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should ignore unrelated lostpointercapture and release active capture on disposal", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom                   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);
        let captured                = null;

        try {
            // Act
            KeyboardControlsTestFixtures.startPointerDrag(element);

            element.dispatch(
                events.LOST_POINTER_CAPTURE,
                { pointerId: KeyboardControlsTestFixtures.UNRELATED_POINTER_ID }
            );

            captured = element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID);
        } finally {
            controls.dispose();
        }

        // Assert
        assert.equal(captured, true);
        assert.equal(element.hasPointerCapture(KeyboardControlsTestFixtures.POINTER_ID), false);
        assert.equal(env.window.listenerCount(events.POINTER_CANCEL), dom.NO_LISTENERS);
        assert.equal(element.listenerCount(events.LOST_POINTER_CAPTURE), dom.NO_LISTENERS);
    });
});

test("'KeyboardControls' should reset key state on blur and when disabled", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const events       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            env.window.dispatch(events.WINDOW_BLUR);
            controls.update(values.FRAME_SECONDS);

            const movingAfterBlur = controls.lastMovement.isMoving;
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.setEnabled(false);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(movingAfterBlur, false);
            assert.equal(controls.lastMovement.isMoving, false);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should preserve the same target physics across active controllers", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const values  = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const target  = new Object3D();
        const element = env.createElement();
        const first   = KeyboardControlsTestFixtures.createControls(env, {}, {}, target, element).controls;
        let second    = null;

        try {
            second = KeyboardControlsTestFixtures.createControls(env, {}, {}, target, element).controls;

            // Act
            second.setEnabled(false);
            ControlsTestFixtures.press(env.window, keys.JUMP);
            first.update(values.FRAME_SECONDS);

            const initialHeight = target.position.y;
            first.setEnabled(false);
            second.setEnabled(true);
            second.update(values.FRAME_SECONDS);

            const heightAfterSwitch = target.position.y;

            for (
                let index = KeyboardControlsTestFixtures.ZERO;
                index < KeyboardControlsTestFixtures.LANDING_FRAME_COUNT;
                index += KeyboardControlsTestFixtures.FRAME_INDEX_INCREMENT
            ) {
                second.update(values.FRAME_SECONDS);
            }

            // Assert
            assert.equal(initialHeight > KeyboardControlsTestFixtures.GROUND_HEIGHT, true);
            assert.equal(heightAfterSwitch > initialHeight, true);
            TestAssertions.assertNear(target.position.y, KeyboardControlsTestFixtures.GROUND_HEIGHT, epsilon);
        } finally {
            first.dispose();
            second?.dispose();
        }
    });
});

test("'KeyboardControls' should start falling from an initially elevated target", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values      = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const target      = new Object3D();
        target.position.y = KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT;

        // Act
        const { controls } = KeyboardControlsTestFixtures.createControls(env, {}, {}, target);

        try {
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(target.position.y < KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT, true);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should preserve shared motion state when one controller is disposed", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const target = new Object3D();
        const first  = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;
        let second   = null;

        try {
            second = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;

            // Act
            first.setEnabled(false);
            ControlsTestFixtures.press(env.window, keys.JUMP);
            second.update(values.FRAME_SECONDS);

            const height = target.position.y;
            second.dispose();
            second = null;
            first.setEnabled(true);
            first.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(target.position.y > height, true);
        } finally {
            first.dispose();
            second?.dispose();
        }
    });
});

test("'KeyboardControls' should create a separate physics state when its target changes", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const previous     = new Object3D();
        const next         = new Object3D();
        const { controls } = KeyboardControlsTestFixtures.createControls(env, {}, {}, previous);
        let nextHeight     = null;

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.JUMP);
            controls.update(values.FRAME_SECONDS);
            ControlsTestFixtures.release(env.window, keys.JUMP);

            controls.setTarget(next);
            controls.update(values.FRAME_SECONDS);
            nextHeight = next.position.y;

            controls.setTarget(next);
        } finally {
            controls.dispose();
        }

        // Assert
        assert.equal(previous.position.y > KeyboardControlsTestFixtures.GROUND_HEIGHT, true);
        assert.equal(nextHeight, KeyboardControlsTestFixtures.GROUND_HEIGHT);
    });
});

test("'KeyboardControls' should release listeners and touch-action when construction fails", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events  = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const camera  = new Camera();
        const target  = new Object3D();
        const failure = KeyboardControlsTestFixtures.failNextRegistration(env.window, events.WINDOW_BLUR);
        const element = env.createElement();
        element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

        // Act & Assert
        assert.throws(() => new KeyboardControls(camera, target, element), error => error === failure);

        for (const event of Object.values(events)) {
            assert.equal(element.listenerCount(event), dom.NO_LISTENERS);
            assert.equal(env.window.listenerCount(event), dom.NO_LISTENERS);
        }

        assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);
    });
});

test("'KeyboardControls' should allow another enable attempt after a failed registration", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom                   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const expectedListenerCount = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EXPECTED_LISTENER_COUNT;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            controls.setEnabled(false);
            const failure = KeyboardControlsTestFixtures.failNextRegistration(element, events.CONTEXT_MENU);

            // Act & Assert
            assert.throws(() => controls.setEnabled(true), error => error === failure);
            assert.equal(element.listenerCount(events.POINTER_DOWN), dom.NO_LISTENERS);
            assert.equal(env.window.listenerCount(events.KEY_DOWN), dom.NO_LISTENERS);
            assert.equal(element.style.touchAction, dom.DISABLED_TOUCH_ACTION);

            controls.setEnabled(true);
            assert.equal(element.listenerCount(events.POINTER_DOWN), expectedListenerCount);
            assert.equal(env.window.listenerCount(events.WINDOW_BLUR), expectedListenerCount);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should preserve the active controller when a second registration fails", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom      = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const values   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const expected = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_JUMP.FIRST_HEIGHT;
        const target   = new Object3D();
        const camera   = new Camera();
        const element  = env.createElement();
        element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

        const first = new TestKeyboardControls(camera, target, element);

        try {
            const failure = KeyboardControlsTestFixtures.failNextRegistration(env.window, events.POINTER_MOVE);

            // Act & Assert
            assert.throws(() => new TestKeyboardControls(camera, target, element), error => error === failure);
            assert.equal(element.listenerCount(events.POINTER_DOWN), values.EXPECTED_LISTENER_COUNT);
            assert.equal(element.style.touchAction, dom.DISABLED_TOUCH_ACTION);

            ControlsTestFixtures.press(env.window, keys.JUMP);
            first.update(values.FRAME_SECONDS);
            TestAssertions.assertNear(target.position.y, expected, values.EPSILON);
        } finally {
            first.dispose();
        }

        assert.equal(element.style.touchAction, dom.CUSTOM_TOUCH_ACTION);

        target.position.y = KeyboardControlsTestFixtures.GROUND_HEIGHT;
        const next = new TestKeyboardControls(camera, target, element);

        try {
            next.update(values.FRAME_SECONDS);
            assert.equal(target.position.y, KeyboardControlsTestFixtures.GROUND_HEIGHT);
        } finally {
            next.dispose();
        }
    });
});

test("'KeyboardControls' should restore touch-action after the last controller is disposed", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const dom     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const element = env.createElement();
        element.style.touchAction = dom.CUSTOM_TOUCH_ACTION;

        let first  = KeyboardControlsTestFixtures.createControls(env, {}, {}, new Object3D(), element).controls;
        let second = null;

        try {
            second = KeyboardControlsTestFixtures.createControls(env, {}, {}, new Object3D(), element).controls;

            // Act
            first.dispose();
            first = null;

            const sharedTouchAction = element.style.touchAction;
            second.dispose();
            second = null;

            const finalTouchAction = element.style.touchAction;

            // Assert
            assert.equal(sharedTouchAction, dom.DISABLED_TOUCH_ACTION);
            assert.equal(finalTouchAction, dom.CUSTOM_TOUCH_ACTION);
        } finally {
            first?.dispose();
            second?.dispose();
        }
    });
});

test("'KeyboardControls' should make dispose idempotent and prevent reuse after disposal", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values                                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const dom                                   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const message                               = KeyboardControlsTestFixtures.EXPECTED_DISPOSED_MESSAGE;
        const { controls, camera, target, element } = KeyboardControlsTestFixtures.createControls(env);

        // Act & Assert
        controls.dispose();
        controls.dispose();

        assert.equal(element.style.touchAction, dom.DEFAULT_TOUCH_ACTION);
        assert.throws(() => controls.setEnabled(true), { message });
        assert.throws(() => controls.update(values.ZERO_FRAME_SECONDS), Error);
        assert.throws(() => controls.setCamera(camera), Error);
        assert.throws(() => controls.setTarget(target), Error);
    });
});

test("'KeyboardControls' should validate update delta and accept a zero frame", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act & Assert
            for (const value of KeyboardControlsTestFixtures.INVALID_DELTA_VALUES) {
                assert.throws(() => controls.update(value), TypeError);
            }

            assert.throws(() => controls.update(KeyboardControlsTestFixtures.NEGATIVE_FRAME_SECONDS), RangeError);

            controls.update(values.ZERO_FRAME_SECONDS);
            assert.equal(controls.lastMovement.speed, KeyboardControlsTestFixtures.ZERO);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should reject a movement delta that overflows to infinity", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act & Assert
            assert.throws(() => controls.update(KeyboardControlsTestFixtures.OVERFLOW_FRAME_SECONDS), RangeError);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should validate enabled flag and preserve unchanged state", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const events       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const dom          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act & Assert
            assert.throws(() => controls.setEnabled(KeyboardControlsTestFixtures.INVALID_ENABLED_VALUE), TypeError);
            assert.equal(env.window.listenerCount(events.KEY_DOWN), values.EXPECTED_LISTENER_COUNT);
            controls.setEnabled(true);

            const enabledCount = env.window.listenerCount(events.KEY_DOWN);
            controls.setEnabled(false);
            controls.setEnabled(false);

            const disabledCount = env.window.listenerCount(events.KEY_DOWN);
            assert.equal(enabledCount, values.EXPECTED_LISTENER_COUNT);
            assert.equal(disabledCount, dom.NO_LISTENERS);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should validate setCamera and setTarget and forward replacements to the subclass", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const camera       = new Camera();
        const target       = new Object3D();

        try {
            // Act & Assert
            assert.throws(() => controls.setCamera(null), TypeError);
            assert.throws(() => controls.setTarget(null), TypeError);

            controls.setCamera(camera);
            controls.setTarget(target);
            controls.update(values.ZERO_FRAME_SECONDS);

            assert.equal(controls.lastCamera, camera);
            assert.equal(controls.lastTarget, target);
            assert.equal(controls.lastRotation.target, target);
            assert.equal(controls.lastRotation.movement, controls.lastMovement);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should validate base target rotation and abstract camera transform", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const camera   = new Camera();
        const target   = new Object3D();
        const element  = env.createElement();
        const controls = new KeyboardControls(camera, target, element);
        const movement = KeyboardControlsTestFixtures.MOVEMENT_DATA;
        const state    = KeyboardControlsTestFixtures.CAMERA_STATE;
        const angle    = KeyboardControlsTestFixtures.INVALID_AZIMUTH;
        const zeroYaw  = KeyboardControlsTestFixtures.ZERO;

        try {
            // Act & Assert
            assert.throws(() => controls.updateTargetRotation(null, movement, zeroYaw), TypeError);
            assert.throws(() => controls.updateTargetRotation(target, null, zeroYaw), TypeError);
            assert.throws(() => controls.updateTargetRotation(target, movement, angle), TypeError);
            controls.updateTargetRotation(target, movement, zeroYaw);

            assert.throws(() => controls.applyCameraTransform(null, state, camera, target), TypeError);
            assert.throws(() => controls.applyCameraTransform(movement, null, camera, target), TypeError);
            assert.throws(() => controls.applyCameraTransform(movement, state, null, target), TypeError);
            assert.throws(() => controls.applyCameraTransform(movement, state, camera, null), TypeError);
            assert.throws(() => controls.applyCameraTransform(movement, state, camera, target), /must be implemented/);
            assert.throws(() => controls.update(values.ZERO_FRAME_SECONDS), /must be implemented/);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should validate movement data and finite movement components", () => {
    // Arrange
    const valid             = KeyboardControlsTestFixtures.MOVEMENT_DATA;
    const invalidContainers = KeyboardControlsTestFixtures.INVALID_DATA_CONTAINERS;
    const invalidMovement   = {
        ...valid,
        isMoving : KeyboardControlsTestFixtures.INVALID_MOVEMENT_FLAG
    };

    // Act & Assert
    for (const container of invalidContainers) {
        assert.throws(() => KeyboardControls.assertMovementData(container), TypeError);
    }

    for (const field of KeyboardControlsTestFixtures.MOVEMENT_FIELDS) {
        for (const value of KeyboardControlsTestFixtures.INVALID_COMPONENTS) {
            const movement = { ...valid, [field]: value };
            assert.throws(() => KeyboardControls.assertMovementData(movement), TypeError);
        }
    }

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
            const state = { ...valid, [field]: value };
            assert.throws(() => KeyboardControls.assertCameraState(state), TypeError);
        }
    }

    assert.doesNotThrow(() => KeyboardControls.assertCameraState(valid));
});

test("'KeyboardControls' should preserve meaningful errors when called by derived classes without context", () => {
    // Arrange
    const component               = KeyboardControlsTestFixtures.INVALID_COMPONENT;
    const invalidMovement         = { ...KeyboardControlsTestFixtures.MOVEMENT_DATA, moveX: component };
    const invalidState            = { ...KeyboardControlsTestFixtures.CAMERA_STATE, bobbingOffset: component };
    const expectedMovementMessage = KeyboardControlsTestFixtures.EXPECTED_MOVEMENT_MESSAGE;
    const expectedCameraMessage   = KeyboardControlsTestFixtures.EXPECTED_CAMERA_MESSAGE;

    // Act & Assert
    assert.throws(() => KeyboardControls.assertMovementData(invalidMovement), { message: expectedMovementMessage });
    assert.throws(() => KeyboardControls.assertCameraState(invalidState), { message: expectedCameraMessage });
});

test("'KeyboardControls' should reject malformed input events", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act & Assert
            assert.throws(
                () => element.dispatchRaw(events.POINTER_DOWN, null),
                TypeError
            );

            for (const type of KeyboardControlsTestFixtures.WINDOW_INPUT_EVENTS) {
                assert.throws(() => env.window.dispatchRaw(type, null), TypeError);
            }
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should exercise every keyboard action without depending on layout", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);
        const cases        = KeyboardControlsTestFixtures.KEY_CASES;

        try {
            // Act & Assert
            for (const input of cases) {
                const down = ControlsTestFixtures.press(env.window, input);
                const up   = ControlsTestFixtures.release(env.window, input);
                assert.equal(down.defaultPrevented, true);
                assert.equal(up.defaultPrevented, true);
            }

            controls.update(values.ZERO_FRAME_SECONDS);
            assert.equal(controls.lastMovement.isMoving, false);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should exercise all fallback key values", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            for (const key of KeyboardControlsTestFixtures.FALLBACK_KEYS) {
                // Act
                const input = { key };
                const down  = ControlsTestFixtures.press(env.window, input);
                const up    = ControlsTestFixtures.release(env.window, input);

                // Assert
                assert.equal(down.defaultPrevented, true);
                assert.equal(up.defaultPrevented, true);
            }
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should update camera bobbing with walking and running frequencies", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const keys    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const element = env.createElement();
        const target  = new Object3D();
        const camera  = new Camera();
        camera.mode   = KeyboardControlsTestFixtures.ACTIVE_BOBBING_MODE;

        const controls = new TestKeyboardControls(
            camera,
            target,
            element,
            KeyboardControlsTestFixtures.BOBBING_OPTIONS,
            { bobbingMode: KeyboardControlsTestFixtures.ACTIVE_BOBBING_MODE }
        );

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

            const walkOffset = controls.lastCameraState.bobbingOffset;
            const walkPitch  = controls.lastCameraState.bobbingPitch;
            ControlsTestFixtures.press(env.window, keys.RUN);
            controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

            const runOffset = controls.lastCameraState.bobbingOffset;
            ControlsTestFixtures.release(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

            const idleOffset = controls.lastCameraState.bobbingOffset;
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            camera.mode = KeyboardControlsTestFixtures.INACTIVE_BOBBING_MODE;
            controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

            const inactivePitch = controls.lastCameraState.bobbingPitch;

            // Assert
            TestAssertions.assertNear(walkOffset, KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_OFFSET, epsilon);
            TestAssertions.assertNear(walkPitch, KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_PITCH, epsilon);
            TestAssertions.assertNear(runOffset, KeyboardControlsTestFixtures.EXPECTED_RUN_BOBBING_OFFSET, epsilon);
            assert.equal(idleOffset, KeyboardControlsTestFixtures.ZERO);
            assert.equal(inactivePitch, KeyboardControlsTestFixtures.ZERO);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should accept key events without an event target and ignore unknown keyup", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const { controls } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const down      = ControlsTestFixtures.press(env.window, keys.FORWARD, { target: null });
            const unknownUp = ControlsTestFixtures.release(env.window, keys.UNKNOWN);
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(down.defaultPrevented, true);
            assert.equal(unknownUp.defaultPrevented, false);
            assert.equal(controls.lastMovement.isMoving, true);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should resume gravity after an external change in target height", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values                      = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const { controls, target }        = KeyboardControlsTestFixtures.createControls(env);
        const expectedHeightBelowOriginal = true;

        try {
            // Act
            target.position.y = KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT;
            controls.update(values.FRAME_SECONDS);

            // Assert
            assert.equal(
                target.position.y < KeyboardControlsTestFixtures.ELEVATED_TARGET_HEIGHT,
                expectedHeightBelowOriginal
            );
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should suppress the canvas context menu while enabled", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const events                = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS;
        const { controls, element } = KeyboardControlsTestFixtures.createControls(env);

        try {
            // Act
            const activeMenu = element.dispatch(events.CONTEXT_MENU);
            controls.setEnabled(false);
            const disabledMenu = element.dispatch(events.CONTEXT_MENU);

            // Assert
            assert.equal(activeMenu.defaultPrevented, true);
            assert.equal(disabledMenu.defaultPrevented, false);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should discard shared movement state when the last controller is disposed", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const target         = new Object3D();
        const epsilon        = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const values         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const keys           = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const expectedHeight = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_JUMP.FIRST_HEIGHT;
        const first          = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;

        // Act
        try {
            ControlsTestFixtures.press(env.window, keys.JUMP);
            first.update(values.FRAME_SECONDS);
        } finally {
            first.dispose();
        }

        target.position.y = KeyboardControlsTestFixtures.GROUND_HEIGHT;
        const second = KeyboardControlsTestFixtures.createControls(env, {}, {}, target).controls;

        try {
            ControlsTestFixtures.press(env.window, keys.JUMP);
            second.update(values.FRAME_SECONDS);
            const actualHeight = target.position.y;

            // Assert
            TestAssertions.assertNear(actualHeight, expectedHeight, epsilon);
        } finally {
            second.dispose();
        }
    });
});

test("'KeyboardControls' should enable bobbing when the configured camera mode is zero", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const keys    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const element = env.createElement();
        const options = KeyboardControlsTestFixtures.BOBBING_OPTIONS;
        const config  = { bobbingMode: KeyboardControlsTestFixtures.ZERO_BOBBING_MODE };
        const target  = new Object3D();
        const camera  = new Camera();
        camera.mode   = KeyboardControlsTestFixtures.ZERO_BOBBING_MODE;

        const controls = new TestKeyboardControls(camera, target, element, options, config);

        try {
            // Act
            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.BOBBING_FRAME_SECONDS);

            // Assert
            TestAssertions.assertNear(
                controls.lastCameraState.bobbingOffset,
                KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_OFFSET,
                epsilon
            );

            TestAssertions.assertNear(
                controls.lastCameraState.bobbingPitch,
                KeyboardControlsTestFixtures.EXPECTED_WALK_BOBBING_PITCH,
                epsilon
            );
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should copy configuration values without mutating caller options", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const keys             = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
        const expectedOptions  = KeyboardControlsTestFixtures.CAMERA_OPTIONS;
        const options          = Object.assign(Object.create(null), expectedOptions);
        const replacementSpeed = KeyboardControlsTestFixtures.REPLACEMENT_MOVE_SPEED;
        const expectedDistance = KeyboardControlsTestFixtures.EXPECTED_WALK;

        // Act
        const { controls, target } = KeyboardControlsTestFixtures.createControls(env, options);

        try {
            const optionsAfterConstruction = { ...options };
            options.moveSpeed = replacementSpeed;

            ControlsTestFixtures.press(env.window, keys.FORWARD);
            controls.update(KeyboardControlsTestFixtures.WALK_SECONDS);

            // Assert
            assert.deepEqual(optionsAfterConstruction, expectedOptions);
            TestAssertions.assertNear(target.position.z, expectedDistance, epsilon);
            assert.equal(options.moveSpeed, replacementSpeed);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should leave the target and camera unchanged without a positioning implementation", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const camera           = new Camera();
        const target           = new Object3D();
        const movement         = KeyboardControlsTestFixtures.MOVEMENT_DATA;
        const state            = KeyboardControlsTestFixtures.CAMERA_STATE;
        const expectedYaw      = KeyboardControlsTestFixtures.INITIAL_YAW;
        const expectedPosition = KeyboardControlsTestFixtures.INITIAL_POSITION;
        const expectedRotation = KeyboardControlsTestFixtures.INITIAL_ROTATION;
        const expectedError    = new Error(KeyboardControlsTestFixtures.EXPECTED_ABSTRACT_TRANSFORM_MESSAGE);

        target.rotation.y = expectedYaw;
        camera.position.set(...expectedPosition);
        camera.rotation.set(...expectedRotation);

        const controls = new KeyboardControls(camera, target, env.createElement());

        try {
            // Act & Assert
            controls.updateTargetRotation(target, movement, state.azimuthRadians);
            const actualYaw = target.rotation.y;
            assert.throws(() => controls.applyCameraTransform(movement, state, camera, target), expectedError);

            const actualPosition = [camera.position.x, camera.position.y, camera.position.z];
            const actualRotation = [camera.rotation.x, camera.rotation.y, camera.rotation.z];
            assert.equal(actualYaw, expectedYaw);
            assert.deepEqual(actualPosition, expectedPosition);
            assert.deepEqual(actualRotation, expectedRotation);
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls' should keep base validation order and contexts with a custom controls name", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const invalidValue           = null;
        const camera                 = new Camera();
        const target                 = new Object3D();
        const movement               = KeyboardControlsTestFixtures.MOVEMENT_DATA;
        const context                = KeyboardControlsTestFixtures.CUSTOM_CONTEXT;
        const config                 = { controlsName: context.name };
        const rotationMovementError  = new TypeError(`${context.rotation} ${context.movementError}`);
        const rotationAngleError     = new TypeError(`${context.rotation} ${context.angleError}`);
        const transformMovementError = new TypeError(`${context.transform} ${context.movementError}`);
        const cameraStateError       = new TypeError(`${context.transform} ${context.stateError}`);
        const controls               = new KeyboardControls(camera, target, env.createElement(), {}, config);

        try {
            // Act & Assert
            assert.throws(
                () => controls.updateTargetRotation(target, invalidValue, invalidValue),
                rotationMovementError
            );

            assert.throws(
                () => controls.applyCameraTransform(invalidValue, invalidValue, invalidValue, invalidValue),
                transformMovementError
            );

            assert.throws(
                () => controls.applyCameraTransform(movement, invalidValue, invalidValue, invalidValue),
                cameraStateError
            );

            for (const azimuthRadians of KeyboardControlsTestFixtures.INVALID_FINITE) {
                assert.throws(
                    () => controls.updateTargetRotation(target, movement, azimuthRadians),
                    rotationAngleError
                );
            }
        } finally {
            controls.dispose();
        }
    });
});

test("'KeyboardControls.update' should call both overrides in order when they delegate to the base methods", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const values        = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const expectedSteps = KeyboardControlsTestFixtures.EXPECTED_STEPS;
        const frameSeconds  = values.FRAME_SECONDS;
        const expectedError = new Error(KeyboardControlsTestFixtures.EXPECTED_ABSTRACT_TRANSFORM_MESSAGE);
        const controls      = new DelegatingControls(new Camera(), new Object3D(), env.createElement());

        try {
            // Act & Assert
            assert.throws(() => controls.update(frameSeconds), expectedError);
            assert.deepEqual(controls.steps, expectedSteps);
        } finally {
            controls.dispose();
        }
    });
});
