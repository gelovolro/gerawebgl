import { PERSON_CONTROLS_FRAME_VALIDATION } from './keyboard-controls.js';
import { MATH_COMMON_VALUES }               from './math.js';

// View-specific settings for the first-person camera
export const FIRST_PERSON_CONTROLS_DEFAULTS = Object.freeze({
    EYE_HEIGHT        : 1.6,
    POLAR_RADIANS     : MATH_COMMON_VALUES.ZERO,
    MIN_POLAR_RADIANS : -1.35,
    MAX_POLAR_RADIANS : 1.35
});

// Names used in constructor and option diagnostics
export const FIRST_PERSON_CONTROLS_NAMES = Object.freeze({
    CONTROLS          : 'FirstPersonControls',
    CAMERA            : 'FirstPersonCamera',
    EYE_HEIGHT        : 'eyeHeight',
    POLAR_RADIANS     : 'polarRadians',
    MIN_POLAR_RADIANS : 'minPolarRadians',
    MAX_POLAR_RADIANS : 'maxPolarRadians'
});

// The diagnostic name stays stable even when a bundler renames the camera constructor
export const FIRST_PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
    ...PERSON_CONTROLS_FRAME_VALIDATION,
    cameraName : FIRST_PERSON_CONTROLS_NAMES.CAMERA
});
