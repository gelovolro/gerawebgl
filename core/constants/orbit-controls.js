import { CONTROLS_EVENTS }    from './controls.js';
import { MATH_COMMON_VALUES } from './math.js';

// Initial target, camera orientation and input settings
export const ORBIT_CONTROLS_DEFAULTS = Object.freeze({
    TARGET_X            : MATH_COMMON_VALUES.ZERO,
    TARGET_Y            : MATH_COMMON_VALUES.ZERO,
    TARGET_Z            : MATH_COMMON_VALUES.ZERO,
    DISTANCE            : 6.0,
    MIN_DISTANCE        : 0.1,
    MAX_DISTANCE        : 1000.0,
    AZIMUTH_RADIANS     : 0.7,
    CAMERA_ROLL_RADIANS : MATH_COMMON_VALUES.ZERO,
    POLAR_RADIANS       : -0.6,
    MIN_POLAR_RADIANS   : -1.5,
    MAX_POLAR_RADIANS   : 1.5,
    ROTATION_SPEED      : MATH_COMMON_VALUES.UNIT,
    ZOOM_SPEED          : MATH_COMMON_VALUES.UNIT,
    ROTATION_ENABLED    : true
});

// Input events supported by the orbit controller
export const ORBIT_CONTROLS_EVENTS = Object.freeze({
    ...CONTROLS_EVENTS,
    WHEEL : 'wheel'
});

// Distance change per wheel delta unit at the default zoom speed
export const ORBIT_CONTROLS_VALUES = Object.freeze({ WHEEL_DISTANCE_MULTIPLIER : 0.01 });

// Allow the wheel handler to prevent page scrolling
export const ORBIT_CONTROLS_WHEEL_OPTIONS = Object.freeze({ passive: false });

// Constructor and public method diagnostics
export const ORBIT_CONTROLS_ERRORS = Object.freeze({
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
