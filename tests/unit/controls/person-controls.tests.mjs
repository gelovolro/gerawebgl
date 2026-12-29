import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { FirstPersonControls }            from '../../../core/controls/first-person-controls.js';
import { ThirdPersonControls }            from '../../../core/controls/third-person-controls.js';
import { FirstPersonCamera }              from '../../../core/scene/first-person-camera.js';
import { ThirdPersonCamera }              from '../../../core/scene/third-person-camera.js';
import { Object3D }                       from '../../../core/scene/object3d.js';
import { ControlsTestFixtures }           from '../../helpers/controls-test-fixtures.mjs';
import { TestAssertions }                 from '../../helpers/test-assertions.mjs';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';
import * as PersonControlsTestConstants   from '../../test-constants/person-controls.js';

class PersonControlsTestFixtures {
    static FRAME_VALIDATION_RESULT  = true;
    static NAME_PROPERTY            = 'name';
    static SHORT_CAMERA_NAME        = 'C';
    static TARGET_STEP              = 'target';
    static CAMERA_STEP              = 'camera';
    static POSITION_STEP            = 'position';
    static ROTATION_STEP            = 'rotation';
    static TARGET_MESSAGE           = '`target` as an `Object3D` instance.';
    static MOVEMENT_ERROR           = '`KeyboardControls.assertMovementData` expects `movement` as an object.';
    static STATE_ERROR              = '`KeyboardControls.assertCameraState` expects `cameraState` as an object.';
    static YAW_OFFSET               = 0.25;
    static HEIGHT_OFFSET            = 0.5;
    static RIGHT_FRAME_SECONDS      = 1 / 60;
    static RAISED_GROUND            = Object.freeze({ groundY: 2 });
    static EXPECTED_VIEW_ROTATION   = Object.freeze([0, Math.PI / 2, 0]);
    static EXPECTED_WALKING_TARGET  = Object.freeze([0, 0, -0.05]);
    static DIRECT_ORIGIN            = Object.freeze([1, 2, 3]);
    static EXPECTED_DIRECT_ROTATION = Object.freeze([0.125, Math.PI / 2, 0]);
    static EXPECTED_JUMP_Y          = 2.322;
    static EXPECTED_WALK_Z          = -0.3;
    static EXPECTED_RUN_Z           = -0.84;
    static EXPECTED_NEXT_Z          = -0.54;
    static EXPECTED_WALK_PITCH      = 0.015666538192549668;
    static EXPECTED_RUN_PITCH       = 0.016169928076391803;
    static EXPECTED_NORMAL_PITCH    = 0;

    static VIEW_OPTIONS = Object.freeze({
        azimuthRadians : Math.PI / 2,
        polarRadians   : 0
    });

    static VIEWS = Object.freeze([
        Object.freeze({
            Controls          : FirstPersonControls,
            Camera            : FirstPersonCamera,
            OtherCamera       : ThirdPersonCamera,
            name              : 'FirstPersonControls',
            cameraName        : 'FirstPersonCamera',
            adjustedYaw       : 1.8207963267948966,
            adjustedHeight    : 2.1,
            idlePosition      : Object.freeze([0, 1.6, 0]),
            walkingPosition   : Object.freeze([0, 1.6, -0.05]),
            idleYaw           : Math.PI / 2,
            walkingYaw        : Math.PI / 2,
            directPosition    : Object.freeze([1, 3.85, 3]),
            walkingHeight     : 1.6391663454813743,
            runningHeight     : 1.6727646763437631,
            replacementHeight : 1.6
        }),

        Object.freeze({
            Controls          : ThirdPersonControls,
            Camera            : ThirdPersonCamera,
            OtherCamera       : FirstPersonCamera,
            name              : 'ThirdPersonControls',
            cameraName        : 'ThirdPersonCamera',
            adjustedYaw       : 0.25,
            adjustedHeight    : 1.9,
            idlePosition      : Object.freeze([6, 1.4, 0]),
            walkingPosition   : Object.freeze([6, 1.4, -0.05]),
            idleYaw           : 0,
            walkingYaw        : Math.PI,
            directPosition    : Object.freeze([7, 3.65, 3]),
            walkingHeight     : 1.4391663454813741,
            runningHeight     : 1.4727646763437632,
            replacementHeight : 1.4
        })
    ]);

    /**
     * Applies subclass offsets through helpers named like the view's internal operations.
     *
     * @param {Function} Controls - Controller class for the current view.
     * @returns {Function}        - Subclass that adjusts target yaw and camera height.
     */
    static createAdjustedControlsClass(Controls) {
        const yawOffset    = this.YAW_OFFSET;
        const heightOffset = this.HEIGHT_OFFSET;

        return class AdjustedControls extends Controls {
            updateTargetRotation(target, movement, azimuthRadians) {
                super.updateTargetRotation(target, movement, azimuthRadians);
                this.applyTargetRotation(target);
            }

            applyTargetRotation(target) {
                target.rotation.y += yawOffset;
            }

            applyCameraTransform(movement, cameraState, camera, target) {
                super.applyCameraTransform(movement, cameraState, camera, target);
                this.applyCameraPosition(camera);
            }

            applyCameraPosition(camera) {
                camera.position.y += heightOffset;
            }
        };
    }

    /**
     * Tracks reads of a subclass property unrelated to the controller's validation rules.
     *
     * @param {Function} Controls - Controller class for the current view.
     * @param {Object} counter    - Getter read counter for this test.
     * @returns {Function}        - Subclass exposing the observable property.
     */
    static createCustomControlsClass(Controls, counter) {
        const readIncrement = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.GETTER_READ_INCREMENT;

        return class CustomControls extends Controls {
            static get frameValidation() {
                counter.reads += readIncrement;
                return PersonControlsTestFixtures.FRAME_VALIDATION_RESULT;
            }
        };
    }

    /**
     * Records the order of the two overrides while delegating to the selected view.
     *
     * @param {Function} Controls    - Controller class for the current view.
     * @param {string[]} actualSteps - Call order for this test.
     * @returns {Function}           - Subclass with both overrides.
     */
    static createDerivedControlsClass(Controls, actualSteps) {
        const targetStep = this.TARGET_STEP;
        const cameraStep = this.CAMERA_STEP;

        return class DerivedControls extends Controls {
            updateTargetRotation(target, movement, azimuthRadians) {
                actualSteps.push(targetStep);
                super.updateTargetRotation(target, movement, azimuthRadians);
            }

            applyCameraTransform(movement, cameraState, camera, target) {
                actualSteps.push(cameraStep);
                super.applyCameraTransform(movement, cameraState, camera, target);
            }
        };
    }

    static components(vector) {
        return [vector.x, vector.y, vector.z];
    }

    static assertVector(actual, expected) {
        const epsilon = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        assert.equal(actual.length, expected.length);

        for (const [index, value] of expected.entries()) {
            TestAssertions.assertNear(actual[index], value, epsilon);
        }
    }

    static listenerCounts(window, element) {
        const events = Object.values(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS);
        return events.map((event) => window.listenerCount(event) + element.listenerCount(event));
    }
}

for (const view of PersonControlsTestFixtures.VIEWS) {
    const { Controls, Camera, OtherCamera, name, cameraName } = view;

    test(`'${name}.update' should lift a target below ground on the first zero-length frame`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const element  = env.createElement();
            const camera   = new Camera();
            const target   = new Object3D();
            const options  = PersonControlsTestFixtures.RAISED_GROUND;
            const seconds  = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
            const initialY = target.position.y;
            let controls   = null;

            try {
                // Act
                controls = new Controls(camera, target, element, options);

                const beforeUpdate = target.position.y;
                controls.update(seconds);

                const actualY = target.position.y;

                // Assert
                assert.equal(beforeUpdate, initialY);
                assert.equal(actualY, options.groundY);
            } finally {
                controls?.dispose();
            }
        });
    });

    test(`'${name}.update' should jump from ground level when the target starts below it`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const element   = env.createElement();
            const camera    = new Camera();
            const target    = new Object3D();
            const options   = PersonControlsTestFixtures.RAISED_GROUND;
            const values    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
            const keys      = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;
            const expectedY = PersonControlsTestFixtures.EXPECTED_JUMP_Y;
            const controls  = new Controls(camera, target, element, options);

            try {
                // Act
                ControlsTestFixtures.press(env.window, keys.JUMP);
                controls.update(values.FRAME_SECONDS);

                const actualY = target.position.y;

                // Assert
                TestAssertions.assertNear(actualY, expectedY, values.EPSILON);
            } finally {
                controls.dispose();
            }
        });
    });

    test(`'${name}.update' should leave same-named target and camera helpers to the subclass`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const epsilon     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
            const camera      = new Camera();
            const target      = new Object3D();
            const options     = PersonControlsTestFixtures.VIEW_OPTIONS;
            const seconds     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
            const expectedYaw = view.adjustedYaw;
            const expectedY   = view.adjustedHeight;

            // Use 'PascalCase', because the factory returns a class constructor
            const AdjustedControls = PersonControlsTestFixtures.createAdjustedControlsClass(Controls);
            const controls         = new AdjustedControls(camera, target, env.createElement(), options);

            try {
                // Act
                controls.update(seconds);

                const actualYaw = target.rotation.y;
                const actualY   = camera.position.y;

                // Assert
                TestAssertions.assertNear(actualYaw, expectedYaw, epsilon);
                TestAssertions.assertNear(actualY, expectedY, epsilon);
            } finally {
                controls.dispose();
            }
        });
    });

    test(`'${name}' should never read a subclass frameValidation property`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const camera        = new Camera();
            const target        = new Object3D();
            const options       = PersonControlsTestFixtures.VIEW_OPTIONS;
            const values        = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
            const seconds       = values.ZERO_FRAME_SECONDS;
            const expectedReads = values.ZERO;
            const counter       = { reads: values.ZERO };
            let controls        = null;

            // Use 'PascalCase', because the factory returns a class constructor
            const CustomControls = PersonControlsTestFixtures.createCustomControlsClass(Controls, counter);

            try {
                // Act
                controls = new CustomControls(camera, target, env.createElement(), options);
                controls.update(seconds);

                const actualPosition = PersonControlsTestFixtures.components(camera.position);
                const actualReads    = counter.reads;

                // Assert
                assert.equal(actualReads, expectedReads);
                PersonControlsTestFixtures.assertVector(actualPosition, view.idlePosition);
            } finally {
                controls?.dispose();
            }
        });
    });

    test(`'${name}' should retain the original camera diagnostics when constructor names change`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const property       = PersonControlsTestFixtures.NAME_PROPERTY;
            const original       = Object.getOwnPropertyDescriptor(Camera, property);
            const shortName      = PersonControlsTestFixtures.SHORT_CAMERA_NAME;
            const camera         = new Camera();
            const otherCamera    = new OtherCamera();
            const target         = new Object3D();
            const element        = env.createElement();
            const movement       = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
            const state          = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE;
            const cameraMessage  = `expects \`camera\` as a \`${cameraName}\` instance.`;
            const initialError   = new TypeError(`\`${name}\` ${cameraMessage}`);
            const transformError = new TypeError(`\`${name}.applyCameraTransform\` ${cameraMessage}`);
            const setterError    = new TypeError(`\`${name}.setCamera\` expects a \`${shortName}\` instance.`);
            const controls       = new Controls(camera, target, element);
            let unexpected       = null;

            try {
                // Act & Assert
                Object.defineProperty(Camera, property, { ...original, value: shortName });
                assert.throws(() => unexpected = new Controls(otherCamera, target, element), initialError);
                assert.throws(() => controls.applyCameraTransform(movement, state, otherCamera, target), transformError);
                assert.throws(() => controls.setCamera(otherCamera), setterError);
            } finally {
                Object.defineProperty(Camera, property, original);
                unexpected?.dispose();
                controls.dispose();
            }
        });
    });

    test(`'${name}.update' should respect both method overrides in derived controls`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const targetStep    = PersonControlsTestFixtures.TARGET_STEP;
            const cameraStep    = PersonControlsTestFixtures.CAMERA_STEP;
            const expectedSteps = [targetStep, cameraStep];
            const actualSteps   = [];
            const seconds       = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
            const camera        = new Camera();
            const options       = PersonControlsTestFixtures.VIEW_OPTIONS;

            // Use 'PascalCase', because the factory returns a class constructor
            const DerivedControls = PersonControlsTestFixtures.createDerivedControlsClass(Controls, actualSteps);
            const controls        = new DerivedControls(camera, new Object3D(), env.createElement(), options);

            try {
                // Act & Assert
                controls.update(seconds);

                const actualPosition = PersonControlsTestFixtures.components(camera.position);
                assert.deepEqual(actualSteps, expectedSteps);
                PersonControlsTestFixtures.assertVector(actualPosition, view.idlePosition);
            } finally {
                controls.dispose();
            }
        });
    });

    test(`'${name}.update' should apply the idle view and then move right in camera space`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const epsilon          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
            const camera           = new Camera({ mode: Camera.Modes.NORMAL });
            const target           = new Object3D();
            const options          = PersonControlsTestFixtures.VIEW_OPTIONS;
            const idleSeconds      = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.ZERO_FRAME_SECONDS;
            const frameSeconds     = PersonControlsTestFixtures.RIGHT_FRAME_SECONDS;
            const expectedRotation = PersonControlsTestFixtures.EXPECTED_VIEW_ROTATION;
            const expectedTarget   = PersonControlsTestFixtures.EXPECTED_WALKING_TARGET;
            const controls         = new Controls(camera, target, env.createElement(), options);

            try {
                // Act
                controls.update(idleSeconds);

                const idlePosition = PersonControlsTestFixtures.components(camera.position);
                const idleRotation = PersonControlsTestFixtures.components(camera.rotation);
                const idleYaw      = target.rotation.y;

                ControlsTestFixtures.press(env.window, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RIGHT);
                controls.update(frameSeconds);

                const walkingPosition = PersonControlsTestFixtures.components(camera.position);
                const walkingRotation = PersonControlsTestFixtures.components(camera.rotation);
                const walkingYaw      = target.rotation.y;
                const actualTarget    = PersonControlsTestFixtures.components(target.position);

                // Assert
                PersonControlsTestFixtures.assertVector(idlePosition, view.idlePosition);
                PersonControlsTestFixtures.assertVector(idleRotation, expectedRotation);
                TestAssertions.assertNear(idleYaw, view.idleYaw, epsilon);

                PersonControlsTestFixtures.assertVector(walkingPosition, view.walkingPosition);
                PersonControlsTestFixtures.assertVector(walkingRotation, expectedRotation);
                TestAssertions.assertNear(walkingYaw, view.walkingYaw, epsilon);

                PersonControlsTestFixtures.assertVector(actualTarget, expectedTarget);
            } finally {
                controls.dispose();
            }
        });
    });

    test(`'${name}.applyCameraTransform' should position the supplied camera before setting its rotation once`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const camera           = new Camera();
            const target           = new Object3D();
            const origin           = PersonControlsTestFixtures.DIRECT_ORIGIN;
            const movement         = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
            const state            = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE;
            const expectedRotation = PersonControlsTestFixtures.EXPECTED_DIRECT_ROTATION;
            const positionStep     = PersonControlsTestFixtures.POSITION_STEP;
            const rotationStep     = PersonControlsTestFixtures.ROTATION_STEP;
            const expectedSteps    = [positionStep, rotationStep];
            const actualSteps      = [];
            const setPosition      = camera.position.set;
            const setRotation      = camera.rotation.set;
            const controls         = new Controls(new Camera(), new Object3D(), env.createElement());

            try {
                target.position.set(...origin);

                camera.position.set = function(...values) {
                    actualSteps.push(positionStep);
                    return setPosition.call(this, ...values);
                };

                camera.rotation.set = function(...values) {
                    actualSteps.push(rotationStep);
                    return setRotation.call(this, ...values);
                };

                // Act
                controls.applyCameraTransform(movement, state, camera, target);

                const actualPosition = PersonControlsTestFixtures.components(camera.position);
                const actualRotation = PersonControlsTestFixtures.components(camera.rotation);

                // Assert
                assert.deepEqual(actualSteps, expectedSteps);
                PersonControlsTestFixtures.assertVector(actualPosition, view.directPosition);
                PersonControlsTestFixtures.assertVector(actualRotation, expectedRotation);
            } finally {
                delete camera.position.set;
                delete camera.rotation.set;
                controls.dispose();
            }
        });
    });

    test(`'${name}.update' should advance bobbing from walking to running and follow the replacement scene`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const epsilon             = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
            const camera              = new Camera({ mode: Camera.Modes.BOBBING });
            const target              = new Object3D();
            const nextCamera          = new Camera({ mode: Camera.Modes.NORMAL });
            const nextTarget          = new Object3D();
            const options             = PersonControlsTestFixtures.VIEW_OPTIONS;
            const seconds             = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.FRAME_SECONDS;
            const expectedWalkZ       = PersonControlsTestFixtures.EXPECTED_WALK_Z;
            const expectedRunZ        = PersonControlsTestFixtures.EXPECTED_RUN_Z;
            const expectedNextZ       = PersonControlsTestFixtures.EXPECTED_NEXT_Z;
            const expectedWalkPitch   = PersonControlsTestFixtures.EXPECTED_WALK_PITCH;
            const expectedRunPitch    = PersonControlsTestFixtures.EXPECTED_RUN_PITCH;
            const expectedNormalPitch = PersonControlsTestFixtures.EXPECTED_NORMAL_PITCH;
            const controls            = new Controls(camera, target, env.createElement(), options);

            try {
                // Act
                ControlsTestFixtures.press(env.window, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RIGHT);
                controls.update(seconds);

                const walkZ      = target.position.z;
                const walkHeight = camera.position.y;
                const walkPitch  = camera.rotation.x;

                ControlsTestFixtures.press(env.window, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.RUN);
                controls.update(seconds);

                const runZ      = target.position.z;
                const runHeight = camera.position.y;
                const runPitch  = camera.rotation.x;

                controls.setCamera(nextCamera);
                controls.setTarget(nextTarget);
                controls.update(seconds);

                const oldZ       = target.position.z;
                const oldHeight  = camera.position.y;
                const nextZ      = nextTarget.position.z;
                const nextHeight = nextCamera.position.y;
                const nextPitch  = nextCamera.rotation.x;

                // Assert
                TestAssertions.assertNear(walkZ, expectedWalkZ, epsilon);
                TestAssertions.assertNear(walkHeight, view.walkingHeight, epsilon);
                TestAssertions.assertNear(walkPitch, expectedWalkPitch, epsilon);

                TestAssertions.assertNear(runZ, expectedRunZ, epsilon);
                TestAssertions.assertNear(runHeight, view.runningHeight, epsilon);
                TestAssertions.assertNear(runPitch, expectedRunPitch, epsilon);

                TestAssertions.assertNear(oldZ, expectedRunZ, epsilon);
                TestAssertions.assertNear(oldHeight, view.runningHeight, epsilon);

                TestAssertions.assertNear(nextZ, expectedNextZ, epsilon);
                TestAssertions.assertNear(nextHeight, view.replacementHeight, epsilon);
                TestAssertions.assertNear(nextPitch, expectedNormalPitch, epsilon);
            } finally {
                controls.dispose();
            }
        });
    });

    test(`'${name}' should validate constructor arguments in order before claiming the input element`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const camera         = new Camera();
            const otherCamera    = new OtherCamera();
            const target         = new Object3D();
            const element        = env.createElement();
            const invalid        = null;
            const values         = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
            const dom            = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
            const invalidOptions = values.INVALID_OPTIONS;
            const invalidSpeed   = { moveSpeed: values.ZERO };
            const expectedAction = dom.DEFAULT_TOUCH_ACTION;
            const events         = Object.values(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS);
            const expectedCounts = events.map(() => dom.NO_LISTENERS);
            const context        = `\`${name}\` expects`;
            const optionsError   = new TypeError(`${context} \`options\` as a plain object.`);
            const cameraError    = new TypeError(`${context} \`camera\` as a \`${cameraName}\` instance.`);
            const targetError    = new TypeError(`${context} ${PersonControlsTestFixtures.TARGET_MESSAGE}`);
            const elementError   = new TypeError(`${context} \`element\` as an \`HTMLElement\`.`);
            const speedError     = new RangeError(`${context} \`moveSpeed\` as a positive number.`);

            // Act & Assert
            for (const options of invalidOptions) {
                assert.throws(() => new Controls(otherCamera, invalid, invalid, options), optionsError);
            }

            assert.throws(() => new Controls(otherCamera, invalid, invalid, invalidSpeed), cameraError);
            assert.throws(() => new Controls(camera, invalid, invalid, invalidSpeed), targetError);
            assert.throws(() => new Controls(camera, target, invalid, invalidSpeed), elementError);
            assert.throws(() => new Controls(camera, target, element, invalidSpeed), speedError);

            const actualCounts = PersonControlsTestFixtures.listenerCounts(env.window, element);
            const actualAction = element.style.touchAction;
            assert.deepEqual(actualCounts, expectedCounts);
            assert.equal(actualAction, expectedAction);
        });
    });

    test(`'${name}' should retain method and static validation contexts for invalid direct calls`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const target           = new Object3D();
            const camera           = new Camera();
            const otherCamera      = new OtherCamera();
            const movement         = PersonControlsTestConstants.PERSON_CONTROLS_IDLE_MOVEMENT;
            const state            = PersonControlsTestConstants.PERSON_CONTROLS_CAMERA_STATE;
            const invalid          = null;
            const rotationContext  = `\`${name}.updateTargetRotation\` expects`;
            const transformContext = `\`${name}.applyCameraTransform\` expects`;
            const targetMessage    = PersonControlsTestFixtures.TARGET_MESSAGE;
            const cameraMessage    = `\`${cameraName}\` instance.`;
            const rotationError    = new TypeError(`${rotationContext} ${targetMessage}`);
            const angleError       = new TypeError(`${rotationContext} \`azimuthRadians\` as a number.`);
            const cameraError      = new TypeError(`${transformContext} \`camera\` as a ${cameraMessage}`);
            const targetError      = new TypeError(`${transformContext} ${targetMessage}`);
            const setCameraError   = new TypeError(`\`${name}.setCamera\` expects a ${cameraMessage}`);
            const setTargetError   = new TypeError(`\`${name}.setTarget\` expects an \`Object3D\` instance.`);
            const movementError    = new TypeError(PersonControlsTestFixtures.MOVEMENT_ERROR);
            const stateError       = new TypeError(PersonControlsTestFixtures.STATE_ERROR);
            const controls         = new Controls(camera, target, env.createElement());

            try {
                // Act & Assert
                assert.throws(() => controls.updateTargetRotation(invalid, invalid, invalid), rotationError);
                assert.throws(() => controls.updateTargetRotation(target, invalid, invalid), movementError);
                assert.throws(() => controls.updateTargetRotation(target, movement, invalid), angleError);
                assert.throws(() => controls.applyCameraTransform(invalid, invalid, invalid, invalid), movementError);
                assert.throws(() => controls.applyCameraTransform(movement, invalid, invalid, invalid), stateError);
                assert.throws(() => controls.applyCameraTransform(movement, state, otherCamera, invalid), cameraError);
                assert.throws(() => controls.applyCameraTransform(movement, state, camera, invalid), targetError);
                assert.throws(() => controls.setCamera(otherCamera), setCameraError);
                assert.throws(() => controls.setTarget(invalid), setTargetError);
            } finally {
                controls.dispose();
            }
        });
    });
}

test("'KeyboardControls' should preserve a jump across views and release shared input on the last disposal", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const epsilon          = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES.EPSILON;
        const target           = new Object3D();
        const values           = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
        const jump             = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_JUMP;
        const dom              = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
        const seconds          = values.FRAME_SECONDS;
        const enabled          = true;
        const disabled         = false;
        const expectedFirstY   = jump.FIRST_HEIGHT;
        const expectedThirdY   = jump.SECOND_HEIGHT;
        const expectedClaim    = dom.DISABLED_TOUCH_ACTION;
        const expectedOriginal = dom.CUSTOM_TOUCH_ACTION;
        const events           = Object.values(KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS);
        const expectedActive   = events.map(() => values.EXPECTED_LISTENER_COUNT);
        const expectedReleased = events.map(() => dom.NO_LISTENERS);

        const element = env.createElement();
        element.style.touchAction = expectedOriginal;

        const first = new FirstPersonControls(new FirstPersonCamera(), target, element);
        let third   = null;

        try {
            third = new ThirdPersonControls(new ThirdPersonCamera(), target, element);

            // Act
            third.setEnabled(disabled);
            ControlsTestFixtures.press(env.window, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS.JUMP);
            first.update(seconds);

            const firstY = target.position.y;
            first.setEnabled(disabled);
            third.setEnabled(enabled);
            third.update(seconds);

            const thirdY = target.position.y;
            first.dispose();
            first.dispose();

            const activeAction = element.style.touchAction;
            const activeCounts = PersonControlsTestFixtures.listenerCounts(env.window, element);
            third.dispose();
            third.dispose();

            const finalAction = element.style.touchAction;
            const finalCounts = PersonControlsTestFixtures.listenerCounts(env.window, element);

            // Assert
            TestAssertions.assertNear(firstY, expectedFirstY, epsilon);
            TestAssertions.assertNear(thirdY, expectedThirdY, epsilon);

            assert.equal(activeAction, expectedClaim);
            assert.deepEqual(activeCounts, expectedActive);

            assert.equal(finalAction, expectedOriginal);
            assert.deepEqual(finalCounts, expectedReleased);
        } finally {
            first.dispose();
            third?.dispose();
        }
    });
});
