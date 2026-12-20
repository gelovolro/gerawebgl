import { PERSON_CONTROLS_FRAME_VALIDATION } from './keyboard-controls.js';

// View-specific settings for the third-person camera
export const THIRD_PERSON_CONTROLS_DEFAULTS = Object.freeze({
    DISTANCE      : 6.0,
    TARGET_HEIGHT : 1.4
});

// Names used in constructor and option diagnostics
export const THIRD_PERSON_CONTROLS_NAMES = Object.freeze({
    CONTROLS      : 'ThirdPersonControls',
    CAMERA        : 'ThirdPersonCamera',
    DISTANCE      : 'distance',
    TARGET_HEIGHT : 'targetHeight'
});

// The diagnostic name stays stable even when a bundler renames the camera constructor
export const THIRD_PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
    ...PERSON_CONTROLS_FRAME_VALIDATION,
    cameraName : THIRD_PERSON_CONTROLS_NAMES.CAMERA
});
