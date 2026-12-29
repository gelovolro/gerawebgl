import { TestConstants } from '../helpers/test-constants.js';

// Browser event names expected by controls tests
export const KEYBOARD_CONTROLS_TEST_EVENTS = Object.freeze({
    KEY_DOWN             : 'keydown',
    KEY_UP               : 'keyup',
    POINTER_DOWN         : 'pointerdown',
    POINTER_MOVE         : 'pointermove',
    POINTER_UP           : 'pointerup',
    POINTER_CANCEL       : 'pointercancel',
    LOST_POINTER_CAPTURE : 'lostpointercapture',
    CONTEXT_MENU         : 'contextmenu',
    WINDOW_BLUR          : 'blur'
});

// Physical keys and fallback values, independent of the production action registry
export const KEYBOARD_CONTROLS_TEST_KEYS = Object.freeze({
    FORWARD       : Object.freeze({ code: 'KeyW', key: 'w' }),
    BACKWARD      : Object.freeze({ code: 'KeyS', key: 's' }),
    LEFT          : Object.freeze({ code: 'KeyA', key: 'a' }),
    RIGHT         : Object.freeze({ code: 'KeyD', key: 'd' }),
    RUN           : Object.freeze({ code: 'ShiftLeft', key: 'Shift' }),
    RUN_RIGHT     : Object.freeze({ code: 'ShiftRight', key: 'Shift' }),
    JUMP          : Object.freeze({ code: 'Space', key: ' ' }),
    UNKNOWN       : Object.freeze({ code: 'KeyQ', key: 'q' }),
    MISSING_CODE  : Object.freeze({ code: undefined, key: 'w' }),
    UNKNOWN_CODE  : Object.freeze({ code: 'Unidentified', key: 'D' }),
    CONTRADICTORY : Object.freeze({ code: 'KeyA', key: 'd' }),
    LEGACY_JUMP   : Object.freeze({ code: undefined, key: 'Spacebar' }),
    EMPTY         : Object.freeze({ code: TestConstants.EMPTY_STRING_CHAR, key: TestConstants.EMPTY_STRING_CHAR })
});

// DOM and pointer values shared with the fake browser environment
export const KEYBOARD_CONTROLS_TEST_DOM = Object.freeze({
    DEFAULT_TAG           : 'DIV',
    INPUT_TAG             : 'INPUT',
    TEXTAREA_TAG          : 'TEXTAREA',
    SELECT_TAG            : 'SELECT',
    DEFAULT_TOUCH_ACTION  : 'auto',
    CUSTOM_TOUCH_ACTION   : 'pan-x',
    DISABLED_TOUCH_ACTION : 'none',
    MIN_POINTER_ID        : 0,
    PRIMARY_BUTTON        : 0,
    SECONDARY_BUTTON      : 2,
    NO_LISTENERS          : 0
});

// Frame inputs and observations shared by keyboard and person controls tests
export const KEYBOARD_CONTROLS_TEST_VALUES = Object.freeze({
    ZERO                    : 0,
    FRAME_SECONDS           : 0.1,
    ZERO_FRAME_SECONDS      : 0,
    EXPECTED_LISTENER_COUNT : 1,
    GETTER_READ_INCREMENT   : 1,
    EPSILON                 : 1e-9,
    INVALID_OPTIONS         : Object.freeze([null, Object.freeze([]), 'bad', 1, false])
});

// Expected target heights after the first two frames of a jump
export const KEYBOARD_CONTROLS_TEST_JUMP = Object.freeze({
    FIRST_HEIGHT  : 0.322,
    SECOND_HEIGHT : 0.546
});

// Documented numeric defaults used as independent test expectations
export const KEYBOARD_CONTROLS_EXPECTED_DEFAULTS = Object.freeze({
    GROUND_Y                        : 0.0,
    AZIMUTH_RADIANS                 : 0.0,
    POLAR_RADIANS                   : -0.35,
    MIN_POLAR_RADIANS               : -1.25,
    MAX_POLAR_RADIANS               : 0.55,
    ROTATION_SPEED                  : 1.0,
    MOVE_SPEED                      : 3.0,
    RUN_SPEED_MULTIPLIER            : 1.8,
    JUMP_SPEED                      : 4.2,
    GRAVITY_ACCELERATION            : 9.8,
    BOBBING_AMPLITUDE_WALK          : 0.05,
    BOBBING_AMPLITUDE_RUN           : 0.09,
    BOBBING_FREQUENCY_WALK          : 9.0,
    BOBBING_FREQUENCY_RUN           : 13.0,
    BOBBING_PITCH_AMPLITUDE_RADIANS : 0.02
});

// Expected public option names and default values
export const KEYBOARD_CONTROLS_EXPECTED_OPTIONS = Object.freeze({
    groundY                      : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.GROUND_Y,
    azimuthRadians               : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.AZIMUTH_RADIANS,
    polarRadians                 : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.POLAR_RADIANS,
    minPolarRadians              : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.MIN_POLAR_RADIANS,
    maxPolarRadians              : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.MAX_POLAR_RADIANS,
    rotationSpeed                : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.ROTATION_SPEED,
    moveSpeed                    : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.MOVE_SPEED,
    runSpeedMultiplier           : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.RUN_SPEED_MULTIPLIER,
    jumpSpeed                    : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.JUMP_SPEED,
    gravity                      : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.GRAVITY_ACCELERATION,
    bobbingAmplitudeWalk         : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.BOBBING_AMPLITUDE_WALK,
    bobbingAmplitudeRun          : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.BOBBING_AMPLITUDE_RUN,
    bobbingFrequencyWalk         : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.BOBBING_FREQUENCY_WALK,
    bobbingFrequencyRun          : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.BOBBING_FREQUENCY_RUN,
    bobbingPitchAmplitudeRadians : KEYBOARD_CONTROLS_EXPECTED_DEFAULTS.BOBBING_PITCH_AMPLITUDE_RADIANS
});

// Expected movement action names
export const KEYBOARD_CONTROLS_EXPECTED_ACTIONS = Object.freeze({
    FORWARD  : 'forward',
    BACKWARD : 'backward',
    LEFT     : 'left',
    RIGHT    : 'right',
    RUN      : 'run',
    JUMP     : 'jump'
});

// Expected pointer limits, movement factors and input tolerance
export const KEYBOARD_CONTROLS_EXPECTED_VALUES = Object.freeze({
    ROTATION_RADIANS_PER_PIXEL : 0.005,
    ROTATE_POINTER_BUTTON      : 0,
    POINTER_ID_RESET           : -1,
    FORWARD_INPUT              : 1,
    BACKWARD_INPUT             : -1,
    NONE                       : 0,
    DEFAULT_SPEED_SCALE        : 1,
    INPUT_EPSILON              : 0.0001
});

// Key names used when the physical code is unavailable
export const KEYBOARD_CONTROLS_TEST_FALLBACK_KEYS = Object.freeze({
    FORWARD  : 'w',
    BACKWARD : 's',
    LEFT     : 'a',
    RIGHT    : 'd',
    RUN      : 'shift',
    JUMP     : ' ',
    SPACEBAR : 'spacebar'
});

// Option names grouped by the lower bound accepted by the constructor
export const KEYBOARD_CONTROLS_TEST_OPTION_FIELDS = Object.freeze({
    POSITIVE : Object.freeze([
        'rotationSpeed',
        'moveSpeed',
        'runSpeedMultiplier',
        'jumpSpeed',
        'gravity',
        'bobbingFrequencyWalk',
        'bobbingFrequencyRun'
    ]),

    NON_NEGATIVE : Object.freeze([
        'bobbingAmplitudeWalk',
        'bobbingAmplitudeRun',
        'bobbingPitchAmplitudeRadians'
    ])
});
