import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { FirstPersonControls }            from '../../../core/controls/first-person-controls.js';
import { FirstPersonCamera }              from '../../../core/scene/first-person-camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { withControlsEnvironment }        from '../../helpers/controls-test-fixtures.mjs';
import { TestConstants }                  from '../../helpers/test-constants.js';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';
import * as PersonControlsTestConstants   from '../../test-constants/person-controls.js';

class FirstPersonControlsTestFixtures {
    static PITCH    = PersonControlsTestConstants.PERSON_CONTROLS_TEST_PITCH;
    static DEFAULTS = PersonControlsTestConstants.FIRST_PERSON_CONTROLS_EXPECTED_DEFAULTS;

    static OMITTED_FIELDS = Object.freeze({
        eyeHeight       : undefined,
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

    static INVALID_PITCH_OPTIONS = Object.freeze({
        INVALID_PITCH   : Object.freeze({ polarRadians: null, minPolarRadians: null }),
        INVALID_MINIMUM : Object.freeze({ minPolarRadians: null }),
        INVALID_MAXIMUM : Object.freeze({ maxPolarRadians: TestConstants.EMPTY_STRING_CHAR }),
        REVERSED_RANGE  : Object.freeze({ minPolarRadians: 1, maxPolarRadians: -1, groundY: null }),
        INFINITE_PITCH  : Object.freeze({ polarRadians: Number.POSITIVE_INFINITY })
    });

    static VALIDATION_ERRORS = Object.freeze({
        HEIGHT : '`FirstPersonControls` expects `eyeHeight` as a positive number.',
        PITCH  : '`FirstPersonControls` expects `polarRadians` as a number.',
        BOUNDS : '`FirstPersonControls` expects `minPolarRadians` and `maxPolarRadians` as numbers.',
        RANGE  : '`FirstPersonControls` expects `minPolarRadians` to be <= `maxPolarRadians`.',
        ANGLES : '`FirstPersonControls` expects `azimuthRadians` and `polarRadians` as numbers.'
    });

    static CUSTOM_EYE_HEIGHT = 2.5;
    static EXPECTED_HEIGHT   = 2.75;
    static EXPECTED_ROTATION = Object.freeze([0.75, Math.PI / 2, 0.25]);
    static INFINITE_YAW      = Number.NEGATIVE_INFINITY;
    static INVALID_YAW       = Number.NaN;
    static INVALID_HEIGHT    = Object.freeze({ eyeHeight: Number.NaN });
}

test("'FirstPersonControls' should use eye height and clamp pitch to the inclusive first-person bounds", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const cases          = FirstPersonControlsTestFixtures.PITCH_CASES;
        const expectedHeight = FirstPersonControlsTestFixtures.DEFAULTS.EYE_HEIGHT;
        const seconds        = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;

        for (const { options, expected } of cases) {
            const camera  = new FirstPersonCamera();
            const target  = new Object3D();
            const element = env.createElement();
            let controls  = null;

            try {
                // Act
                controls = new FirstPersonControls(camera, target, element, options);
                controls.update(seconds);

                const actualPitch  = camera.rotation.x;
                const actualHeight = camera.position.y;

                // Assert
                assert.equal(actualPitch, expected);
                assert.equal(actualHeight, expectedHeight);
            } finally {
                controls?.dispose();
            }
        }
    });
});

test("'FirstPersonControls' should preserve eye height and pitch validation order before registering input", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera         = new FirstPersonCamera();
        const target         = new Object3D();
        const element        = env.createElement();
        const invalidHeights = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_POSITIVE;
        const pitchOptions   = FirstPersonControlsTestFixtures.INVALID_PITCH_OPTIONS;
        const errors         = FirstPersonControlsTestFixtures.VALIDATION_ERRORS;
        const expectedAction = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM.DEFAULT_TOUCH_ACTION;
        const heightError    = new RangeError(errors.HEIGHT);
        const pitchError     = new TypeError(errors.PITCH);
        const boundsError    = new TypeError(errors.BOUNDS);
        const rangeError     = new RangeError(errors.RANGE);
        const anglesError    = new TypeError(errors.ANGLES);
        const create         = (options) => new FirstPersonControls(camera, target, element, options);

        // Act & Assert
        for (const eyeHeight of invalidHeights) {
            const options = { eyeHeight, ...pitchOptions.INVALID_PITCH };
            assert.throws(() => create(options), heightError);
        }

        assert.throws(() => create(pitchOptions.INVALID_PITCH), pitchError);
        assert.throws(() => create(pitchOptions.INVALID_MINIMUM), boundsError);
        assert.throws(() => create(pitchOptions.INVALID_MAXIMUM), boundsError);
        assert.throws(() => create(pitchOptions.REVERSED_RANGE), rangeError);
        assert.throws(() => create(pitchOptions.INFINITE_PITCH), anglesError);

        const actualAction = element.style.touchAction;
        assert.equal(actualAction, expectedAction);
    });
});

test("'FirstPersonControls.updateTargetRotation' should set only yaw on the supplied idle target", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target   = new Object3D();
        const movement = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const azimuth  = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE.azimuthRadians;
        const initial  = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INITIAL_ROTATION;
        const expected = FirstPersonControlsTestFixtures.EXPECTED_ROTATION;
        const controls = new FirstPersonControls(new FirstPersonCamera(), new Object3D(), env.createElement());

        try {
            // Act & Assert
            target.rotation.set(...initial);
            controls.updateTargetRotation(target, movement, azimuth);

            const actual = [target.rotation.x, target.rotation.y, target.rotation.z];
            assert.deepEqual(actual, expected);
        } finally {
            controls.dispose();
        }
    });
});

test("'FirstPersonControls.updateTargetRotation' should delegate non-finite numeric yaw to the target vector", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const target        = new Object3D();
        const movement      = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const infiniteYaw   = FirstPersonControlsTestFixtures.INFINITE_YAW;
        const invalidYaw    = FirstPersonControlsTestFixtures.INVALID_YAW;
        const expectedError = new TypeError(PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES.INVALID_VECTOR_Y);
        const controls      = new FirstPersonControls(new FirstPersonCamera(), target, env.createElement());

        try {
            // Act & Assert
            controls.updateTargetRotation(target, movement, infiniteYaw);

            const yawAfterInfinity = target.rotation.y;
            assert.throws(() => controls.updateTargetRotation(target, movement, invalidYaw), expectedError);

            const yawAfterFailure = target.rotation.y;
            assert.equal(yawAfterInfinity, infiniteYaw);
            assert.equal(yawAfterFailure, infiniteYaw);
        } finally {
            controls.dispose();
        }
    });
});

test("'FirstPersonControls.applyCameraTransform' should use custom eye height with a null-prototype options object", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera         = new FirstPersonCamera();
        const target         = new Object3D();
        const eyeHeight      = FirstPersonControlsTestFixtures.CUSTOM_EYE_HEIGHT;
        const options        = Object.assign(Object.create(null), { eyeHeight });
        const movement       = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
        const state          = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE;
        const expectedHeight = FirstPersonControlsTestFixtures.EXPECTED_HEIGHT;
        const controls       = new FirstPersonControls(camera, target, env.createElement(), options);

        try {
            // Act & Assert
            controls.applyCameraTransform(movement, state, camera, target);
            const actualHeight = camera.position.y;
            assert.equal(actualHeight, expectedHeight);
        } finally {
            controls.dispose();
        }
    });
});

test("'FirstPersonControls' should leave camera rotation unchanged when NaN eye height prevents positioning", () => {
    withControlsEnvironment((env) => {
        // Arrange
        const camera           = new FirstPersonCamera();
        const target           = new Object3D();
        const options          = FirstPersonControlsTestFixtures.INVALID_HEIGHT;
        const values           = PersonControlsTestConstants.PERSON_CONTROLS_TEST_VALUES;
        const expectedRotation = values.INITIAL_ROTATION;
        const expectedError    = new TypeError(values.INVALID_VECTOR_Y);
        const seconds          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
        const controls         = new FirstPersonControls(camera, target, env.createElement(), options);

        try {
            // Act & Assert
            camera.rotation.set(...expectedRotation);
            assert.throws(() => controls.update(seconds), expectedError);

            const actualRotation = [camera.rotation.x, camera.rotation.y, camera.rotation.z];
            assert.deepEqual(actualRotation, expectedRotation);
        } finally {
            controls.dispose();
        }
    });
});
