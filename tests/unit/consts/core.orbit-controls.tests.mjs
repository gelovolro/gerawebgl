import test                        from 'node:test';
import assert                      from 'node:assert/strict';
import * as OrbitControlsConstants from '../../../core/constants/orbit-controls.js';

class OrbitControlsConstantsTestFixtures {
    static DEFAULTS = Object.freeze({
        TARGET_X            : 0,
        TARGET_Y            : 0,
        TARGET_Z            : 0,
        DISTANCE            : 6,
        MIN_DISTANCE        : 0.1,
        MAX_DISTANCE        : 1000,
        AZIMUTH_RADIANS     : 0.7,
        CAMERA_ROLL_RADIANS : 0,
        POLAR_RADIANS       : -0.6,
        MIN_POLAR_RADIANS   : -1.5,
        MAX_POLAR_RADIANS   : 1.5,
        ROTATION_SPEED      : 1,
        ZOOM_SPEED          : 1,
        ROTATION_ENABLED    : true
    });

    static EVENTS = Object.freeze({
        POINTER_DOWN         : 'pointerdown',
        POINTER_MOVE         : 'pointermove',
        POINTER_UP           : 'pointerup',
        POINTER_CANCEL       : 'pointercancel',
        LOST_POINTER_CAPTURE : 'lostpointercapture',
        CONTEXT_MENU         : 'contextmenu',
        WINDOW_BLUR          : 'blur',
        WHEEL                : 'wheel'
    });

    static WHEEL_OPTIONS = Object.freeze({ passive: false });
    static VALUES        = Object.freeze({ WHEEL_DISTANCE_MULTIPLIER: 0.01 });

    static ERRORS = Object.freeze({
        CAMERA_TYPE           : '`OrbitControls` expects `camera` as a `Camera` derived-instance.',
        ELEMENT_TYPE          : '`OrbitControls` expects `element` as an `HTMLElement`.',
        OPTIONS_TYPE          : '`OrbitControls` expects `options` as a plain object.',
        TARGET_FINITE         : '`OrbitControls` options: `targetX/Y/Z` must be finite.',
        DISTANCE_FINITE       : '`OrbitControls` options: `distance/minDistance/maxDistance` must be finite.',
        ANGLE_FINITE          : '`OrbitControls` options: angle values must be finite.',
        SET_TARGET_FINITE     : '`OrbitControls.setTarget` expects finite `x/y/z` components.',
        POSITION_FINITE       : '`OrbitControls.update` requires finite camera coordinates.',
        TARGET_TYPE           : '`OrbitControls` options: `targetX/Y/Z` must be numbers.',
        DISTANCE_TYPE         : '`OrbitControls` options: `distance/minDistance/maxDistance` must be numbers.',
        DISTANCE_POSITIVE     : '`OrbitControls` options: `distance/minDistance/maxDistance` must be positive numbers.',
        DISTANCE_RANGE        : '`OrbitControls` options: `minDistance` must be less or equal to `maxDistance`.',
        ANGLE_TYPE            : '`OrbitControls` options: angle values must be numbers.',
        POLAR_RANGE           : '`OrbitControls` options: `minPolarRadians` must be less or equal to `maxPolarRadians`.',
        ROTATION_SPEED        : '`OrbitControls` options: `rotationSpeed` must be a positive number.',
        ZOOM_SPEED            : '`OrbitControls` options: `zoomSpeed` must be a positive number.',
        SET_TARGET_TYPE       : '`OrbitControls.setTarget` expects numeric `x/y/z` components.',
        SET_CAMERA_TYPE       : '`OrbitControls.setCamera` expects a `Camera` derived-instance.',
        ROTATION_ENABLED_TYPE : '`OrbitControls.setRotationEnabled` expects a boolean.'
    });
}

test("'OrbitControls' should preserve immutable camera and input defaults", () => {
    // Arrange
    const expectedDefaults = OrbitControlsConstantsTestFixtures.DEFAULTS;
    const expectedValues   = OrbitControlsConstantsTestFixtures.VALUES;
    const expectedFrozen   = true;

    // Act
    const defaults = OrbitControlsConstants.ORBIT_CONTROLS_DEFAULTS;
    const values   = OrbitControlsConstants.ORBIT_CONTROLS_VALUES;

    // Assert
    assert.deepEqual(defaults, expectedDefaults);
    assert.deepEqual(values, expectedValues);
    assert.equal(Object.isFrozen(defaults), expectedFrozen);
    assert.equal(Object.isFrozen(values), expectedFrozen);
});

test("'OrbitControls' should preserve browser event names and allow wheel cancellation", () => {
    // Arrange
    const expectedEvents  = OrbitControlsConstantsTestFixtures.EVENTS;
    const expectedOptions = OrbitControlsConstantsTestFixtures.WHEEL_OPTIONS;
    const expectedFrozen  = true;

    // Act
    const events  = OrbitControlsConstants.ORBIT_CONTROLS_EVENTS;
    const options = OrbitControlsConstants.ORBIT_CONTROLS_WHEEL_OPTIONS;

    // Assert
    assert.deepEqual(events, expectedEvents);
    assert.deepEqual(options, expectedOptions);
    assert.equal(Object.isFrozen(events), expectedFrozen);
    assert.equal(Object.isFrozen(options), expectedFrozen);
});

test("'OrbitControls' should preserve constructor and method diagnostics", () => {
    // Arrange
    const expectedErrors = OrbitControlsConstantsTestFixtures.ERRORS;
    const expectedFrozen = true;

    // Act
    const errors = OrbitControlsConstants.ORBIT_CONTROLS_ERRORS;

    // Assert
    assert.deepEqual(errors, expectedErrors);
    assert.equal(Object.isFrozen(errors), expectedFrozen);
});
