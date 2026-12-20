import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { ThirdPersonControls }            from '../../../core/controls/third-person-controls.js';
import { ThirdPersonCamera }              from '../../../core/scene/third-person-camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { withControlsEnvironment }        from '../../helpers/controls-test-fixtures.mjs';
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

    static INVALID_OPTIONS = Object.freeze({ targetHeight: null, groundY: null });

    static VALIDATION_ERRORS = Object.freeze({
        DISTANCE : '`ThirdPersonControls` expects `distance` as a positive number.',
        HEIGHT   : '`ThirdPersonControls` expects `targetHeight` as a number.'
    });

    static MOVEMENT = Object.freeze({
        moveX    : -3,
        moveZ    : 4,
        isMoving : true,
        speed    : 5
    });

    static EXPECTED_YAW = -0.6435011087932844;

    static CUSTOM_ORBIT = Object.freeze({
        options       : Object.freeze({ distance: 4, targetHeight: -1 }),
        state         : Object.freeze({
            ...PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE,
            azimuthRadians : Math.PI / 3,
            polarRadians   : Math.PI / 6
        }),
        expectedX     : 3,
        expectedY     : -2.75,
        expectedZ     : Math.sqrt(3),
        expectedPitch : 0.6485987755982988
    });

    static INVALID_ORBITS = Object.freeze([
        Object.freeze({
            options : Object.freeze({ distance: Number.NaN }),
            message : PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_VECTOR_X
        }),
        Object.freeze({
            options : Object.freeze({ distance: Number.POSITIVE_INFINITY }),
            message : PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_VECTOR_X
        }),
        Object.freeze({
            options : Object.freeze({ targetHeight: Number.NaN }),
            message : PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_VECTOR_Y
        })
    ]);
}

test("'ThirdPersonControls' should inherit the initial pitch and inclusive bounds from keyboard controls", () => {
    withControlsEnvironment((env) => {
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
    withControlsEnvironment((env) => {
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

test("'ThirdPersonControls' should reject distance before target height and shared movement options", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera           = new ThirdPersonCamera();
        const target           = new Object3D();
        const element          = env.createElement();
        const invalidDistances = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_POSITIVE;
        const invalidOptions   = ThirdPersonControlsTestFixtures.INVALID_OPTIONS;
        const errors           = ThirdPersonControlsTestFixtures.VALIDATION_ERRORS;
        const distanceError    = new RangeError(errors.DISTANCE);
        const heightError      = new TypeError(errors.HEIGHT);
        const expectedAction   = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TOUCH_ACTION;
        const create           = (options) => new ThirdPersonControls(camera, target, element, options);

        // Act & Assert
        for (const distance of invalidDistances) {
            const options = { distance, ...invalidOptions };
            assert.throws(() => create(options), distanceError);
        }

        assert.throws(() => create(invalidOptions), heightError);

        const actualAction = element.style.touchAction;
        assert.equal(actualAction, expectedAction);
    });
});

test("'ThirdPersonControls.updateTargetRotation' should keep idle yaw and face the signed movement direction", () => {
    withControlsEnvironment((env) => {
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
    withControlsEnvironment((env) => {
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

test("'ThirdPersonControls' should defer invalid orbit coordinates to the camera position vector", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const cases            = ThirdPersonControlsTestFixtures.INVALID_ORBITS;
        const seconds          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
        const expectedRotation = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INITIAL_ROTATION;

        for (const { options, message } of cases) {
            const camera   = new ThirdPersonCamera();
            const target   = new Object3D();
            const error    = new TypeError(message);
            const controls = new ThirdPersonControls(camera, target, env.createElement(), options);

            try {
                camera.rotation.set(...expectedRotation);

                // Act & Assert
                assert.throws(() => controls.update(seconds), error);
                const actualRotation = [camera.rotation.x, camera.rotation.y, camera.rotation.z];

                assert.deepEqual(actualRotation, expectedRotation);
            } finally {
                controls.dispose();
            }
        }
    });
});
