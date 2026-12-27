import test                     from 'node:test';
import assert                   from 'node:assert/strict';
import { OrbitControls }        from '../../../core/controls/orbit-controls.js';
import { Camera }               from '../../../core/scene/camera.js';
import { PerspectiveCamera }    from '../../../core/scene/perspective-camera.js';
import { OrthographicCamera }   from '../../../core/scene/orthographic-camera.js';
import { ControlsTestFixtures } from '../../helpers/controls-test-fixtures.mjs';
import { TestAssertions }       from '../../helpers/test-assertions.mjs';
import { TestConstants }        from '../../helpers/test-constants.js';

class OrbitControlsTestFixtures {
    static DEFAULT_DISTANCE = 6;
    static SHIFTED_X        = -4;
    static EXPECTED_YAW     = -0.2;
    static EXPECTED_PITCH   = -0.5;
    static WHEEL_DISTANCE   = 8;
    static WHEEL_DELTA      = 100;
    static NO_LISTENERS     = 0;
    static EPSILON          = TestConstants.DEFAULT_EPSILON_VALUE;

    static DEFAULT_ROTATION = Object.freeze([-0.6, 0.7, 0]);
    static ORIGIN           = Object.freeze([0, 0, 0]);
    static SHIFTED_TARGET   = Object.freeze([-4, 0, 0]);
    static TARGET           = Object.freeze([1, 2, 3]);
    static POSITION         = Object.freeze([1, 2, 9]);
    static OBLIQUE_POSITION = Object.freeze([4.464101615137754, 0, 3]);
    static PERSPECTIVE      = Object.freeze([Math.PI / 3, 1, 0.1, 100]);
    static ORTHOGRAPHIC     = Object.freeze([-2, 2, -2, 2, 0.1, 100]);
    static DOWN             = Object.freeze({ pointerId: 7, button: 0, clientX: 10, clientY: 10 });
    static OTHER            = Object.freeze({ ...this.DOWN, pointerId: 8 });
    static SECONDARY        = Object.freeze({ ...this.DOWN, button: 2 });
    static MOVE             = Object.freeze({ ...this.DOWN, clientX: 30, clientY: 110 });
    static ELEMENT_EVENTS   = Object.freeze(['pointerdown', 'lostpointercapture', 'wheel', 'contextmenu']);
    static WINDOW_EVENTS    = Object.freeze(['pointermove', 'pointerup', 'pointercancel', 'blur']);
    static END_EVENTS       = Object.freeze(['pointerup', 'pointercancel', 'lostpointercapture', 'blur']);

    static INVALID_TYPES = Object.freeze([
        'targetX',
        'targetY',
        'targetZ',
        'distance',
        'minDistance',
        'maxDistance',
        'azimuthRadians',
        'polarRadians',
        'minPolarRadians',
        'maxPolarRadians'
    ]);

    static INVALID_RANGES = Object.freeze([
        Object.freeze({ distance: 0 }),
        Object.freeze({ minDistance: 0 }),
        Object.freeze({ maxDistance: 0 }),
        Object.freeze({ minDistance: 3, maxDistance: 2 }),
        Object.freeze({ minPolarRadians: 1, maxPolarRadians: -1 }),
        Object.freeze({ rotationSpeed: 0 }),
        Object.freeze({ zoomSpeed: 0 })
    ]);

    static OBLIQUE_OPTIONS = Object.freeze({
        targetX        : 1,
        targetY        : 2,
        targetZ        : 3,
        distance       : 4,
        azimuthRadians : Math.PI / 2,
        polarRadians   : Math.PI / 6
    });

    static OPTIONS = Object.freeze({
        azimuthRadians  : 0,
        polarRadians    : 0,
        minPolarRadians : -0.5,
        maxPolarRadians : 0.5,
        minDistance     : 2,
        maxDistance     : 10,
        rotationSpeed   : 2,
        zoomSpeed       : 2
    });

    static withControls(callback) {
        ControlsTestFixtures.withEnvironment(env => {
            const element  = env.createElement();
            const camera   = new Camera();
            const controls = new OrbitControls(camera, element, this.OPTIONS);

            try {
                callback({ camera, element, controls, window: env.window });
            } finally {
                controls.dispose();
            }
        });
    }

    static components(vector) {
        return [vector.x, vector.y, vector.z];
    }

    static endGesture(event, element, window) {
        if (event === 'lostpointercapture') {
            element.losePointerCapture(this.DOWN.pointerId);
        } else {
            window.dispatch(event, this.DOWN);

            if (event === 'pointerup' && element.hasPointerCapture(this.DOWN.pointerId)) {
                element.losePointerCapture(this.DOWN.pointerId);
            }
        }
    }
}

test("'OrbitControls' should initialize the default orbit", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const element  = env.createElement();
        const camera   = new Camera();
        const controls = new OrbitControls(camera, element);

        try {
            // Act
            controls.update();

            const target   = OrbitControlsTestFixtures.components(controls.target);
            const rotation = OrbitControlsTestFixtures.components(camera.rotation);

            // Assert
            assert.deepEqual(target, OrbitControlsTestFixtures.ORIGIN);
            assert.deepEqual(rotation, OrbitControlsTestFixtures.DEFAULT_ROTATION);
            assert.equal(controls.distance, OrbitControlsTestFixtures.DEFAULT_DISTANCE);
            assert.equal(controls.isRotationEnabled(), true);
        } finally {
            controls.dispose();
        }
    });
});

test("'OrbitControls.update' should orbit an offset target at the configured angles", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const element  = env.createElement();
        const camera   = new Camera();
        const options  = OrbitControlsTestFixtures.OBLIQUE_OPTIONS;
        const epsilon  = OrbitControlsTestFixtures.EPSILON;
        const controls = new OrbitControls(camera, element, options);

        const [expectedX, expectedY, expectedZ] = OrbitControlsTestFixtures.OBLIQUE_POSITION;

        try {
            // Act
            controls.update();

            const [x, y, z] = OrbitControlsTestFixtures.components(camera.position);

            // Assert
            TestAssertions.assertNear(x, expectedX, epsilon);
            TestAssertions.assertNear(y, expectedY, epsilon);
            TestAssertions.assertNear(z, expectedZ, epsilon);
        } finally {
            controls.dispose();
        }
    });
});

test("'OrbitControls' should validate constructor arguments before registering input", () => {
    ControlsTestFixtures.withEnvironment(env => {
        // Arrange
        const element = env.createElement();
        const camera  = new Camera();
        const fields  = OrbitControlsTestFixtures.INVALID_TYPES;
        const ranges  = OrbitControlsTestFixtures.INVALID_RANGES;

        // Act & Assert
        assert.throws(() => new OrbitControls(null, element), TypeError);
        assert.throws(() => new OrbitControls(camera, null), TypeError);
        assert.throws(() => new OrbitControls(camera, element, null), TypeError);
        assert.throws(() => new OrbitControls(camera, element, []), TypeError);

        for (const field of fields) {
            const options = { [field]: null };
            assert.throws(() => new OrbitControls(camera, element, options), TypeError);
        }

        for (const options of ranges) {
            assert.throws(() => new OrbitControls(camera, element, options), RangeError);
        }

        assert.equal(element.listenerCount('pointerdown'), OrbitControlsTestFixtures.NO_LISTENERS);
    });
});

test("'OrbitControls' should reject an invalid camera, target or rotation flag", () => {
    OrbitControlsTestFixtures.withControls(({ controls }) => {
        // Arrange
        const [x, y, z] = OrbitControlsTestFixtures.TARGET;

        // Act & Assert
        assert.throws(() => controls.setCamera(null), TypeError);
        assert.throws(() => controls.setTarget(null, y, z), TypeError);
        assert.throws(() => controls.setTarget(x, null, z), TypeError);
        assert.throws(() => controls.setTarget(x, y, null), TypeError);
        assert.throws(() => controls.setRotationEnabled(null), TypeError);
    });
});

test("'OrbitControls.update' should track the target and skip unchanged frames across camera switches", () => {
    OrbitControlsTestFixtures.withControls(({ controls }) => {
        // Arrange
        const camera   = new PerspectiveCamera(...OrbitControlsTestFixtures.PERSPECTIVE);
        const next     = new OrthographicCamera(...OrbitControlsTestFixtures.ORTHOGRAPHIC);
        const expected = OrbitControlsTestFixtures.POSITION;
        const shiftedX = OrbitControlsTestFixtures.SHIFTED_X;

        // Act
        controls.setCamera(camera);
        controls.update();
        controls.setTarget(...OrbitControlsTestFixtures.TARGET);
        controls.update();

        const position = OrbitControlsTestFixtures.components(camera.position);
        camera.position.x = shiftedX;
        controls.update();

        const cleanX = camera.position.x;
        controls.setCamera(next);
        controls.update();

        const replacement = OrbitControlsTestFixtures.components(next.position);
        controls.target.x = shiftedX;
        controls.update();

        // Assert
        assert.deepEqual(position, expected);
        assert.equal(cleanX, shiftedX);
        assert.deepEqual(replacement, expected);
        assert.equal(next.position.x, shiftedX);
    });
});

test("'OrbitControls.update' should track direct changes without replacing the target callback", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const target   = controls.target;
        const shiftedX = OrbitControlsTestFixtures.SHIFTED_X;
        const expected = OrbitControlsTestFixtures.POSITION;
        const changes  = [];

        // Synchronize the camera and clear the initial dirty flag before testing target changes
        controls.update();
        target.setOnChange(() => changes.push(OrbitControlsTestFixtures.components(target)));

        // Act
        target.x = shiftedX;
        controls.update();

        const actualX = camera.position.x;
        target.set(...OrbitControlsTestFixtures.TARGET);
        controls.update();

        const position = OrbitControlsTestFixtures.components(camera.position);
        camera.position.x = shiftedX;
        controls.update();

        // Assert
        assert.equal(actualX, shiftedX);
        assert.deepEqual(position, expected);
        assert.equal(camera.position.x, shiftedX);
        assert.deepEqual(changes, [OrbitControlsTestFixtures.SHIFTED_TARGET, OrbitControlsTestFixtures.TARGET]);
    });
});

test("'OrbitControls.update' should detect individual target changes after clearing the callback", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const target    = controls.target;
        const [x, y, z] = OrbitControlsTestFixtures.TARGET;
        const expected  = OrbitControlsTestFixtures.POSITION;

        // Synchronize the camera and clear the initial dirty flag before testing target changes
        controls.update();
        target.setOnChange(null);

        // Act
        target.x = x;
        controls.update();

        const actualX = camera.position.x;
        target.y = y;
        controls.update();

        const actualY = camera.position.y;
        target.z = z;
        controls.update();

        const actualZ = camera.position.z;

        // Assert
        assert.deepEqual([actualX, actualY, actualZ], expected);
    });
});

test("'OrbitControls.update' should retry invalid target coordinates until corrected", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const target   = controls.target;
        const shiftedX = OrbitControlsTestFixtures.SHIFTED_X;

        // Synchronize the camera and clear the initial dirty flag before testing target changes
        controls.update();
        target.setOnChange(null);

        const previous = OrbitControlsTestFixtures.components(camera.position);

        // Act & Assert
        target.x = Number.POSITIVE_INFINITY;
        assert.throws(() => controls.update(), RangeError);
        assert.throws(() => controls.update(), RangeError);
        assert.deepEqual(OrbitControlsTestFixtures.components(camera.position), previous);

        target.x = shiftedX;
        controls.update();
        assert.equal(camera.position.x, shiftedX);
    });
});

test("'OrbitControls.update' should apply a distance requested by the camera position callback on the next frame", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const initial   = OrbitControlsTestFixtures.DEFAULT_DISTANCE;
        const requested = OrbitControlsTestFixtures.OPTIONS.minDistance;

        camera.position.setOnChange(() => {
            camera.position.setOnChange(null);
            controls.setDistance(requested);
        });

        // Act
        controls.update();
        const firstZ = camera.position.z;

        controls.update();
        const nextZ = camera.position.z;

        // Assert
        assert.equal(firstZ, initial);
        assert.equal(nextZ, requested);
    });
});

test("'OrbitControls.update' should retry a failed camera write without another distance change", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const distance = OrbitControlsTestFixtures.OPTIONS.maxDistance;
        const failure  = new Error('Camera position callback failed');

        // Synchronize the camera before testing a distance change with an unchanged target
        controls.update();
        controls.setDistance(distance);
        camera.position.setOnChange(() => { throw failure; });

        // Act & Assert
        assert.throws(() => controls.update(), error => error === failure);

        camera.position.setOnChange(null);
        camera.position.z = OrbitControlsTestFixtures.DEFAULT_DISTANCE;
        controls.update();

        assert.equal(camera.position.z, distance);
    });
});

test("'OrbitControls.setDistance' should clamp the distance and ignore non-finite changes", () => {
    OrbitControlsTestFixtures.withControls(({ controls, camera }) => {
        // Arrange
        const options = OrbitControlsTestFixtures.OPTIONS;
        const delta   = OrbitControlsTestFixtures.WHEEL_DELTA;

        // Act
        controls.setDistance(-delta);
        controls.update();

        const minimum = camera.position.z;
        controls.setDistance(delta);
        controls.update();

        const maximum = camera.position.z;
        controls.setDistance(Number.NaN);
        controls.setDistance(Number.NEGATIVE_INFINITY);

        // Assert
        assert.equal(minimum, options.minDistance);
        assert.equal(maximum, options.maxDistance);
        assert.equal(controls.distance, maximum);
    });
});

test("'OrbitControls' should rotate only for the active pointer and clamp pitch", () => {
    OrbitControlsTestFixtures.withControls(({ controls, element, window, camera }) => {
        // Arrange
        const other   = OrbitControlsTestFixtures.OTHER;
        const epsilon = OrbitControlsTestFixtures.EPSILON;

        // Act
        const secondary = element.dispatch('pointerdown', OrbitControlsTestFixtures.SECONDARY);
        const down      = element.dispatch('pointerdown', OrbitControlsTestFixtures.DOWN);
        const duplicate = element.dispatch('pointerdown', other);
        const ignored   = window.dispatch('pointermove', other);

        window.dispatch('pointerup', other);
        window.dispatch('pointercancel', other);
        element.dispatch('lostpointercapture', other);

        const move = window.dispatch('pointermove', OrbitControlsTestFixtures.MOVE);
        controls.update();

        // Assert
        assert.equal(secondary.defaultPrevented, false);
        assert.equal(down.defaultPrevented, true);
        assert.equal(duplicate.defaultPrevented, false);
        assert.equal(ignored.defaultPrevented, false);
        assert.equal(move.defaultPrevented, true);

        TestAssertions.assertNear(camera.rotation.y, OrbitControlsTestFixtures.EXPECTED_YAW, epsilon);
        TestAssertions.assertNear(camera.rotation.x, OrbitControlsTestFixtures.EXPECTED_PITCH, epsilon);
    });
});

for (const event of OrbitControlsTestFixtures.END_EVENTS) {
    test(`'OrbitControls' should stop rotating after ${event} and accept another pointer`, () => {
        OrbitControlsTestFixtures.withControls(({ controls, element, window, camera }) => {
            // Arrange
            const down = OrbitControlsTestFixtures.DOWN;
            element.dispatch('pointerdown', down);

            // Act
            OrbitControlsTestFixtures.endGesture(event, element, window);

            const stale = window.dispatch('pointermove', OrbitControlsTestFixtures.MOVE);
            const next  = element.dispatch('pointerdown', OrbitControlsTestFixtures.OTHER);
            controls.update();

            // Assert
            assert.equal(element.hasPointerCapture(down.pointerId), false);
            assert.equal(stale.defaultPrevented, false);
            assert.equal(next.defaultPrevented, true);
            assert.deepEqual(OrbitControlsTestFixtures.components(camera.rotation), OrbitControlsTestFixtures.ORIGIN);
        });
    });
}

test("'OrbitControls' should allow a new drag when pointer capture fails", () => {
    OrbitControlsTestFixtures.withControls(({ element, window }) => {
        // Arrange
        const capture = element.setPointerCapture;
        const failure = new Error('Pointer capture failed');

        element.setPointerCapture = () => { throw failure; };

        // Act & Assert
        try {
            assert.throws(() => element.dispatch('pointerdown', OrbitControlsTestFixtures.DOWN), error => error === failure);
        } finally {
            element.setPointerCapture = capture;
        }

        const stale = window.dispatch('pointermove', OrbitControlsTestFixtures.MOVE);
        const next  = element.dispatch('pointerdown', OrbitControlsTestFixtures.OTHER);

        assert.equal(stale.defaultPrevented, false);
        assert.equal(next.defaultPrevented, true);
    });
});

test("'OrbitControls' should keep wheel input available while rotation is disabled", () => {
    OrbitControlsTestFixtures.withControls(({ controls, element, window }) => {
        // Arrange
        const down   = OrbitControlsTestFixtures.DOWN;
        const deltaY = OrbitControlsTestFixtures.WHEEL_DELTA;
        element.dispatch('pointerdown', down);

        // Act
        controls.setRotationEnabled(false);

        const captured = element.hasPointerCapture(down.pointerId);
        const disabled = element.dispatch('pointerdown', down);
        const move     = window.dispatch('pointermove', OrbitControlsTestFixtures.MOVE);
        const invalid  = element.dispatch('wheel', { deltaY: null });
        const wheel    = element.dispatch('wheel', { deltaY });
        const menu     = element.dispatch('contextmenu');

        controls.setRotationEnabled(true);

        const next = element.dispatch('pointerdown', down);

        // Assert
        assert.equal(captured, false);
        assert.equal(disabled.defaultPrevented, false);
        assert.equal(move.defaultPrevented, false);
        assert.equal(invalid.defaultPrevented, false);
        assert.equal(wheel.defaultPrevented, true);
        assert.equal(menu.defaultPrevented, true);
        assert.equal(controls.distance, OrbitControlsTestFixtures.WHEEL_DISTANCE);
        assert.equal(next.defaultPrevented, true);
    });
});

test("'OrbitControls.dispose' should release capture and remove every listener", () => {
    OrbitControlsTestFixtures.withControls(({ controls, element, window }) => {
        // Arrange
        const down     = OrbitControlsTestFixtures.DOWN;
        const expected = OrbitControlsTestFixtures.NO_LISTENERS;
        element.dispatch('pointerdown', down);

        // Act
        controls.dispose();
        controls.dispose();

        // Assert
        assert.equal(element.hasPointerCapture(down.pointerId), false);

        for (const event of OrbitControlsTestFixtures.ELEMENT_EVENTS) {
            assert.equal(element.listenerCount(event), expected);
        }

        for (const event of OrbitControlsTestFixtures.WINDOW_EVENTS) {
            assert.equal(window.listenerCount(event), expected);
        }
    });
});
