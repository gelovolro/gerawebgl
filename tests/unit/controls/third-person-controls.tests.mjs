import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { ThirdPersonControls }            from '../../../core/controls/third-person-controls.js';
import { ThirdPersonCamera }              from '../../../core/scene/third-person-camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { ControlsTestFixtures }           from '../../helpers/controls-test-fixtures.mjs';
import { TestConstants }                  from '../../helpers/test-constants.js';
import { MATH_NON_FINITE_VALUES }         from '../../test-constants/math.js';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';
import * as PersonControlsTestConstants   from '../../test-constants/person-controls.js';

class ThirdPersonControlsTestFixtures {
    static PITCH    = PersonControlsTestConstants.PERSON_CONTROLS_TEST_PITCH;
    static DEFAULTS = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_DEFAULTS;

    static OMITTED_FIELDS = Object.freeze({
        distance        : undefined,
        targetHeight    : undefined,
        polarRadians    : undefined,
        minPolarRadians : undefined,
        maxPolarRadians : undefined
    });

    static PITCH_CASES = Object.freeze([
        Object.freeze({ options: undefined                , expected: this.DEFAULTS.POLAR_RADIANS }),
        Object.freeze({ options: this.OMITTED_FIELDS      , expected: this.DEFAULTS.POLAR_RADIANS }),
        Object.freeze({ options: this.PITCH.BELOW_MINIMUM , expected: this.DEFAULTS.MIN_POLAR_RADIANS }),
        Object.freeze({ options: this.PITCH.ABOVE_MAXIMUM , expected: this.DEFAULTS.MAX_POLAR_RADIANS }),
        Object.freeze({ options: this.PITCH.EQUAL_BOUNDS  , expected: this.PITCH.FIXED_PITCH })
    ]);

    static DEFAULT_ORBIT = Object.freeze({
        cases     : Object.freeze([undefined, this.OMITTED_FIELDS]),
        expectedX : 0,
        expectedY : 3.457386844732708,
        expectedZ : 5.636236277084273
    });

    static INVALID_TYPES     = Object.freeze([null, false, '1']);
    static INVALID_DISTANCES = Object.freeze([0, -0, -1, ...MATH_NON_FINITE_VALUES]);
    static INVALID_OPTIONS   = Object.freeze({ targetHeight: null, groundY: null });
    static INVALID_RANGES    = Object.freeze({ targetHeight: Number.NaN, groundY: null });

    static VALIDATION_ERRORS = Object.freeze({
        DISTANCE_TYPE : '`ThirdPersonControls` expects `distance` as a number.',
        HEIGHT_TYPE   : '`ThirdPersonControls` expects `targetHeight` as a number.',
        DISTANCE      : '`ThirdPersonControls` expects `distance` as a positive number.',
        HEIGHT        : '`ThirdPersonControls` expects `targetHeight` as a finite number.'
    });

    static MOVEMENT = Object.freeze({
        moveX    : -3,
        moveZ    : 4,
        isMoving : true,
        speed    : 5
    });

    static EXPECTED_YAW = -0.6435011087932844;
    static INITIAL_YAW  = 0.7;

    static DIRECTIONS = Object.freeze([
        Object.freeze({ input: KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.FORWARD  , yaw: Math.PI }),
        Object.freeze({ input: KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.BACKWARD , yaw: 0 }),
        Object.freeze({ input: KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.LEFT     , yaw: -Math.PI / 2 }),
        Object.freeze({ input: KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RIGHT    , yaw: Math.PI / 2 })
    ]);

    static CUSTOM_ORBIT = Object.freeze({
        expectedX     : 3,
        expectedY     : -2.75,
        expectedZ     : Math.sqrt(3),
        expectedPitch : 0.6485987755982988,
        options       : Object.freeze({ distance: 4, targetHeight: -1 }),
        state         : Object.freeze({
            ...PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE,
            azimuthRadians : Math.PI / 3,
            polarRadians   : Math.PI / 6
        })
    });

    static VALID_ORBITS = Object.freeze([
        Object.freeze({ distance: Number.MIN_VALUE, targetHeight: 0   , expectedX: Number.MIN_VALUE, expectedY: 0.25  }),
        Object.freeze({ distance: 2.5             , targetHeight: -1  , expectedX: 2.5             , expectedY: -0.75 }),
        Object.freeze({ distance: 4               , targetHeight: 1.5 , expectedX: 4               , expectedY: 1.75  })
    ]);
}

test("'ThirdPersonControls' should inherit the initial pitch and inclusive bounds from keyboard controls", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const cases   = ThirdPersonControlsTestFixtures.PITCH_CASES;
        const seconds = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;

        for (const { options, expected } of cases) {
            const camera  = new ThirdPersonCamera();
            const target  = new Object3D();
            const element = env.createElement();
            let controls  = null;

            try {
                // Act
                controls = new ThirdPersonControls(camera, target, element, options);
                controls.update(seconds);

                const actual = camera.rotation.x;

                // Assert
                assert.equal(actual, expected);
            } finally {
                controls?.dispose();
            }
        }
    });
});

test("'ThirdPersonControls' should resolve the default orbit with omitted and undefined fields", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const orbit   = ThirdPersonControlsTestFixtures.DEFAULT_ORBIT;
        const seconds = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
        const epsilon = TestConstants.DEFAULT_EPSILON_VALUE;

        for (const options of orbit.cases) {
            const camera  = new ThirdPersonCamera();
            const target  = new Object3D();
            const element = env.createElement();
            let controls  = null;

            try {
                // Act
                controls = new ThirdPersonControls(camera, target, element, options);
                controls.update(seconds);

                const { x, y, z } = camera.position;

                // Assert
                assert.equal(x, orbit.expectedX);
                assert.ok(Math.abs(y - orbit.expectedY) < epsilon);
                assert.ok(Math.abs(z - orbit.expectedZ) < epsilon);
            } finally {
                controls?.dispose();
            }
        }
    });
});

test("'ThirdPersonControls' should validate orbit types before ranges and orbit ranges before shared movement options", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const camera         = new ThirdPersonCamera();
        const target         = new Object3D();
        const element        = env.createElement();
        const invalidTypes   = ThirdPersonControlsTestFixtures.INVALID_OPTIONS;
        const invalidRanges  = ThirdPersonControlsTestFixtures.INVALID_RANGES;
        const errors         = ThirdPersonControlsTestFixtures.VALIDATION_ERRORS;
        const distanceType   = new TypeError(errors.DISTANCE_TYPE);
        const heightType     = new TypeError(errors.HEIGHT_TYPE);
        const distanceError  = new RangeError(errors.DISTANCE);
        const heightError    = new RangeError(errors.HEIGHT);
        const expectedAction = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TOUCH_ACTION;
        const create         = (options) => new ThirdPersonControls(camera, target, element, options);

        // Act & Assert
        for (const distance of ThirdPersonControlsTestFixtures.INVALID_TYPES) {
            const options = { distance, ...invalidTypes };
            assert.throws(() => create(options), distanceType);
        }

        for (const distance of ThirdPersonControlsTestFixtures.INVALID_DISTANCES) {
            const typeOptions  = { distance, ...invalidTypes };
            const rangeOptions = { distance, ...invalidRanges };
            assert.throws(() => create(typeOptions), heightType);
            assert.throws(() => create(rangeOptions), distanceError);
        }

        assert.throws(() => create(invalidTypes), heightType);
        assert.throws(() => create(invalidRanges), heightError);

        const actualAction = element.style.touchAction;
        assert.equal(actualAction, expectedAction);
    });
});

for (const { input, yaw } of ThirdPersonControlsTestFixtures.DIRECTIONS) {
    test(`'ThirdPersonControls.update' should preserve yaw on a zero frame and then face ${input.code} movement`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const values     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
            const initialYaw = ThirdPersonControlsTestFixtures.INITIAL_YAW;
            const orbit      = ThirdPersonControlsTestFixtures.DEFAULT_ORBIT;
            const epsilon    = TestConstants.DEFAULT_EPSILON_VALUE;
            const camera     = new ThirdPersonCamera();

            const target = new Object3D();
            target.rotation.y = initialYaw;

            const controls = new ThirdPersonControls(camera, target, env.createElement());

            try {
                // Act
                ControlsTestFixtures.press(env.window, input);
                controls.update(values.ZERO_FRAME_SECONDS);

                const pausedYaw = target.rotation.y;
                const cameraZ   = camera.position.z;
                controls.update(values.FRAME_SECONDS);

                const movingYaw = target.rotation.y;

                // Assert
                assert.equal(pausedYaw, initialYaw);
                assert.ok(Math.abs(cameraZ - orbit.expectedZ) < epsilon);
                assert.equal(movingYaw, yaw);
            } finally {
                controls.dispose();
            }
        });
    });
}

test("'ThirdPersonControls.updateTargetRotation' should keep idle yaw and face the signed movement direction", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const target      = new Object3D();
        const idle        = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const moving      = ThirdPersonControlsTestFixtures.MOVEMENT;
        const initial     = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INITIAL_ROTATION;
        const expectedYaw = ThirdPersonControlsTestFixtures.EXPECTED_YAW;
        const epsilon     = TestConstants.DEFAULT_EPSILON_VALUE;
        const controls    = new ThirdPersonControls(new ThirdPersonCamera(), new Object3D(), env.createElement());

        try {
            for (const azimuth of MATH_NON_FINITE_VALUES) {
                target.rotation.set(...initial);

                // Act
                controls.updateTargetRotation(target, idle, azimuth);

                const idleRotation = [target.rotation.x, target.rotation.y, target.rotation.z];
                controls.updateTargetRotation(target, moving, azimuth);

                const actualYaw = target.rotation.y;

                // Assert
                assert.deepEqual(idleRotation, initial);
                assert.ok(Math.abs(actualYaw - expectedYaw) < epsilon);
            }
        } finally {
            controls.dispose();
        }
    });
});

test("'ThirdPersonControls.applyCameraTransform' should orbit a lowered target at a custom distance and pitch", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const camera   = new ThirdPersonCamera();
        const target   = new Object3D();
        const movement = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const orbit    = ThirdPersonControlsTestFixtures.CUSTOM_ORBIT;
        const epsilon  = TestConstants.DEFAULT_EPSILON_VALUE;
        const controls = new ThirdPersonControls(camera, target, env.createElement(), orbit.options);

        try {
            // Act
            controls.applyCameraTransform(movement, orbit.state, camera, target);

            const { x, y, z } = camera.position;
            const actualPitch = camera.rotation.x;

            // Assert
            assert.ok(Math.abs(x - orbit.expectedX) < epsilon);
            assert.ok(Math.abs(y - orbit.expectedY) < epsilon);
            assert.ok(Math.abs(z - orbit.expectedZ) < epsilon);
            assert.ok(Math.abs(actualPitch - orbit.expectedPitch) < epsilon);
        } finally {
            controls.dispose();
        }
    });
});

test("'ThirdPersonControls' should reject invalid orbit options before changing the camera or registering input", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const dom              = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const expectedAction   = dom.CUSTOM_TOUCH_ACTION;
        const expectedRotation = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INITIAL_ROTATION;
        const events           = Object.values(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS);
        const errors           = ThirdPersonControlsTestFixtures.VALIDATION_ERRORS;
        const distanceType     = new TypeError(errors.DISTANCE_TYPE);
        const heightType       = new TypeError(errors.HEIGHT_TYPE);
        const distanceError    = new RangeError(errors.DISTANCE);
        const heightError      = new RangeError(errors.HEIGHT);
        const invalidTypes     = ThirdPersonControlsTestFixtures.INVALID_TYPES;
        const invalidDistances = ThirdPersonControlsTestFixtures.INVALID_DISTANCES;
        const invalidHeights   = MATH_NON_FINITE_VALUES;

        const cases = [
            ...invalidTypes.map((distance)       => ({ options: { distance }    , error: distanceType  })),
            ...invalidTypes.map((targetHeight)   => ({ options: { targetHeight }, error: heightType    })),
            ...invalidDistances.map((distance)   => ({ options: { distance }    , error: distanceError })),
            ...invalidHeights.map((targetHeight) => ({ options: { targetHeight }, error: heightError   }))
        ];

        for (const { options, error } of cases) {
            const camera  = new ThirdPersonCamera();
            const target  = new Object3D();
            const element = env.createElement();
            let controls  = null;

            camera.rotation.set(...expectedRotation);
            element.style.touchAction = expectedAction;

            try {
                // Act & Assert
                assert.throws(() => controls = new ThirdPersonControls(camera, target, element, options), error);

                const actualRotation = [camera.rotation.x, camera.rotation.y, camera.rotation.z];
                assert.deepEqual(actualRotation, expectedRotation);
                assert.equal(element.style.touchAction, expectedAction);

                for (const event of events) {
                    assert.equal(env.window.listenerCount(event), dom.NO_LISTENERS);
                    assert.equal(element.listenerCount(event), dom.NO_LISTENERS);
                }
            } finally {
                controls?.dispose();
            }
        }
    });
});

test("'ThirdPersonControls' should accept positive finite distances and signed finite target heights", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const movement = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const state    = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE;
        const cases    = ThirdPersonControlsTestFixtures.VALID_ORBITS;

        for (const { distance, targetHeight, expectedX, expectedY } of cases) {
            const camera  = new ThirdPersonCamera();
            const target  = new Object3D();
            const element = env.createElement();
            const options = { distance, targetHeight };
            let controls  = null;

            try {
                // Act
                controls = new ThirdPersonControls(camera, target, element, options);
                controls.applyCameraTransform(movement, state, camera, target);

                const { x, y } = camera.position;

                // Assert
                assert.equal(x, expectedX);
                assert.equal(y, expectedY);
            } finally {
                controls?.dispose();
            }
        }
    });
});
