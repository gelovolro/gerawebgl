// Expected eye height and pitch bounds for 'FirstPersonControls'
export const FIRST_PERSON_CONTROLS_EXPECTED_DEFAULTS = Object.freeze({
    EYE_HEIGHT        : 1.6,
    POLAR_RADIANS     : 0,
    MIN_POLAR_RADIANS : -1.35,
    MAX_POLAR_RADIANS : 1.35
});

// Expected orbit distance and target height for 'ThirdPersonControls'
export const THIRD_PERSON_CONTROLS_EXPECTED_DEFAULTS = Object.freeze({
    DISTANCE      : 6,
    TARGET_HEIGHT : 1.4
});

// Frame inputs for direct calls outside the regular update loop
export const PERSON_CONTROLS_IDLE_MOVEMENT = Object.freeze({
    moveX    : 0,
    moveZ    : 0,
    isMoving : false,
    speed    : 0
});

// Camera angles and bobbing offsets shared by both views
export const PERSON_CONTROLS_CAMERA_STATE = Object.freeze({
    azimuthRadians : Math.PI / 2,
    polarRadians   : 0,
    bobbingOffset  : 0.25,
    bobbingPitch   : 0.125
});

// Invalid dimensions, initial rotation and vector errors shared by both views
export const PERSON_CONTROLS_TEST_VALUES = Object.freeze({
    INVALID_POSITIVE : Object.freeze([null, false, 0, -1, Number.NEGATIVE_INFINITY]),
    INITIAL_ROTATION : Object.freeze([0.75, -0.5, 0.25]),
    INVALID_VECTOR_X : 'Vector3 component "x" must be a valid number.',
    INVALID_VECTOR_Y : 'Vector3 component "y" must be a valid number.'
});

// Shared inputs for clamping the initial pitch in both views
export const PERSON_CONTROLS_TEST_PITCH = Object.freeze({
    BELOW_MINIMUM : Object.freeze({ polarRadians: -2 }),
    ABOVE_MAXIMUM : Object.freeze({ polarRadians: 2 }),
    EQUAL_BOUNDS  : Object.freeze({ minPolarRadians: 0.5, maxPolarRadians: 0.5 }),
    FIXED_PITCH   : 0.5
});
