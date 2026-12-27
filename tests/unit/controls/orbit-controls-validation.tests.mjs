import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import { OrbitControls }                  from '../../../core/controls/orbit-controls.js';
import { Camera }                         from '../../../core/scene/camera.js';
import { ControlsTestFixtures }           from '../../helpers/controls-test-fixtures.mjs';
import { MATH_NON_FINITE_VALUES }         from '../../test-constants/math.js';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';

class OrbitValidationTestFixtures {
    static FIELDS = Object.freeze([
        'targetX',
        'targetY',
        'targetZ',
        'distance',
        'minDistance',
        'maxDistance',
        'azimuthRadians',
        'polarRadians',
        'minPolarRadians',
        'maxPolarRadians',
        'rotationSpeed',
        'zoomSpeed'
    ]);

    static ZERO     = 0;
    static AXES     = Object.freeze(['x', 'y', 'z']);
    static TARGET   = Object.freeze([1, 2, 3]);
    static ORIGIN   = Object.freeze([0, 0, 0]);
    static ROTATION = Object.freeze([-0.2, -0.1, 0]);
    static DOWN     = Object.freeze({ button: 0, pointerId: 7, clientX: 0, clientY: 0 });
    static MOVE     = Object.freeze({ ...this.DOWN, clientX: 20, clientY: 40 });
    static OPTIONS  = Object.freeze({ azimuthRadians: 0, polarRadians: 0 });
    static SPEEDS   = Object.freeze({ ...this.OPTIONS, rotationSpeed: Number.MAX_VALUE, zoomSpeed: Number.MAX_VALUE });
    static FIXED    = Object.freeze({ minDistance: 2, maxDistance: 2, minPolarRadians: 0.5, maxPolarRadians: 0.5 });

    static OVERFLOW = Object.freeze({
        ...this.OPTIONS,
        distance    : Number.MAX_VALUE,
        maxDistance : Number.MAX_VALUE,
        targetZ     : Number.MAX_VALUE
    });

    static components(vector) {
        return [vector.x, vector.y, vector.z];
    }

    static withOrbit(callback, options = this.OPTIONS) {
        ControlsTestFixtures.withEnvironment(env => {
            const camera   = new Camera();
            const element  = env.createElement();
            const controls = new OrbitControls(camera, element, options);

            try {
                callback({ camera, element, controls, window: env.window });
            } finally {
                controls.dispose();
            }
        });
    }
}

for (const field of OrbitValidationTestFixtures.FIELDS) {
    test(`'OrbitControls' should reject non-finite ${field} before registration`, () => {
        ControlsTestFixtures.withEnvironment(env => {
            // Arrange
            const dom     = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_DOM;
            const camera  = new Camera();
            const element = env.createElement();

            // Act & Assert
            for (const value of MATH_NON_FINITE_VALUES) {
                const options = { [field]: value };
                assert.throws(() => new OrbitControls(camera, element, options), RangeError);
            }

            assert.equal(element.style.touchAction, dom.DEFAULT_TOUCH_ACTION);
            assert.equal(element.listenerCount('pointerdown'), dom.NO_LISTENERS);
            assert.equal(env.window.listenerCount('pointermove'), dom.NO_LISTENERS);
        });
    });
}

test("'OrbitControls.setTarget' should reject non-finite coordinates without moving the target", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls }) => {
        // Arrange
        const expected  = OrbitValidationTestFixtures.TARGET;
        const [x, y, z] = expected;
        controls.setTarget(x, y, z);

        // Act & Assert
        for (const value of MATH_NON_FINITE_VALUES) {
            assert.throws(() => controls.setTarget(value, y, z), RangeError);
            assert.throws(() => controls.setTarget(x, value, z), RangeError);
            assert.throws(() => controls.setTarget(x, y, value), RangeError);
            assert.deepEqual(OrbitValidationTestFixtures.components(controls.target), expected);
        }
    });
});

test("'OrbitControls.update' should protect the camera after direct target changes and recover", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls, camera }) => {
        // Arrange
        const zero     = OrbitValidationTestFixtures.ZERO;
        const expected = OrbitValidationTestFixtures.ORIGIN;

        // Act & Assert
        for (const axis of OrbitValidationTestFixtures.AXES) {
            controls.target[axis] = Number.POSITIVE_INFINITY;

            assert.throws(() => controls.update(), RangeError);
            assert.deepEqual(OrbitValidationTestFixtures.components(camera.position), expected);
            assert.deepEqual(OrbitValidationTestFixtures.components(camera.rotation), expected);

            controls.target[axis] = zero;
        }

        controls.update();
        assert.equal(camera.position.z, controls.distance);
    });
});

test("'OrbitControls.update' should reject position overflow before writing camera coordinates", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls, camera }) => {
        // Arrange
        const expected = OrbitValidationTestFixtures.ORIGIN;

        // Act & Assert
        assert.throws(() => controls.update(), RangeError);
        assert.deepEqual(OrbitValidationTestFixtures.components(camera.position), expected);
    }, OrbitValidationTestFixtures.OVERFLOW);
});

test("'OrbitControls' should ignore non-finite input without losing the next drag", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls, element, window, camera }) => {
        // Arrange
        const down     = OrbitValidationTestFixtures.DOWN;
        const distance = controls.distance;
        const expected = OrbitValidationTestFixtures.ROTATION;

        // Act
        for (const value of MATH_NON_FINITE_VALUES) {
            controls.setDistance(value);
            element.dispatch('wheel', { deltaY: value });
            element.dispatch('pointerdown', { ...down, pointerId: value });
            element.dispatch('pointerdown', { ...down, clientX: value });
            element.dispatch('pointerdown', { ...down, clientY: value });
        }

        const accepted = element.dispatch('pointerdown', down);

        for (const value of MATH_NON_FINITE_VALUES) {
            window.dispatch('pointermove', { ...down, clientX: value });
            window.dispatch('pointermove', { ...down, clientY: value });
        }

        window.dispatch('pointermove', OrbitValidationTestFixtures.MOVE);
        controls.update();

        // Assert
        assert.equal(accepted.defaultPrevented, true);
        assert.equal(controls.distance, distance);
        assert.deepEqual(OrbitValidationTestFixtures.components(camera.rotation), expected);
    });
});

test("'OrbitControls' should ignore overflowing rotation and wheel deltas", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls, camera, element, window }) => {
        // Arrange
        const down     = OrbitValidationTestFixtures.DOWN;
        const limit    = Number.MAX_VALUE;
        const distance = controls.distance;
        const expected = OrbitValidationTestFixtures.ORIGIN;
        element.dispatch('pointerdown', down);

        // Act
        const horizontal = window.dispatch('pointermove', { ...down, clientX: limit });
        const vertical   = window.dispatch('pointermove', { ...down, clientY: limit });
        const wheel      = element.dispatch('wheel', { deltaY: limit });
        controls.update();

        // Assert
        assert.equal(horizontal.defaultPrevented, false);
        assert.equal(vertical.defaultPrevented, false);
        assert.equal(wheel.defaultPrevented, false);
        assert.equal(controls.distance, distance);
        assert.deepEqual(OrbitValidationTestFixtures.components(camera.rotation), expected);
    }, OrbitValidationTestFixtures.SPEEDS);
});

test("'OrbitControls' should allow equal distance and pitch bounds", () => {
    OrbitValidationTestFixtures.withOrbit(({ controls, camera }) => {
        // Arrange
        const expected = OrbitValidationTestFixtures.FIXED;

        // Act
        controls.update();

        // Assert
        assert.equal(controls.distance, expected.minDistance);
        assert.equal(camera.rotation.x, expected.minPolarRadians);
    }, OrbitValidationTestFixtures.FIXED);
});
