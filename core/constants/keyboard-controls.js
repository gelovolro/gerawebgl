import { ECMASCRIPT_TYPEOF_RESULTS } from './ecmascript-types.js';
import { MATH_COMMON_VALUES }        from './math.js';

// Private defaults for controls constructor configuration
export const KEYBOARD_CONTROLS_CONFIG = Object.freeze({ DEFAULT_NAME : 'KeyboardControls' });

// Person controls use the default contexts of the static assertions and accept numeric yaw
export const PERSON_CONTROLS_FRAME_VALIDATION = Object.freeze({
    rotationContext  : undefined,
    transformContext : undefined,
    isAzimuth        : (value) => typeof value === ECMASCRIPT_TYPEOF_RESULTS.NUMBER
});

// Numeric options grouped by their allowed lower bounds
export const KEYBOARD_CONTROLS_OPTION_FIELDS = Object.freeze({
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

// Immutable validation rules for numeric configuration fields
export const KEYBOARD_CONTROLS_OPTION_BOUND_RULES = Object.freeze([
    Object.freeze({
        fields    : KEYBOARD_CONTROLS_OPTION_FIELDS.POSITIVE,
        allowZero : false
    }),

    Object.freeze({
        fields    : KEYBOARD_CONTROLS_OPTION_FIELDS.NON_NEGATIVE,
        allowZero : true
    })
]);

// EventTarget methods used for symmetric registration and cleanup
export const KEYBOARD_CONTROLS_LISTENER_METHODS = Object.freeze({
    ADD    : 'addEventListener',
    REMOVE : 'removeEventListener'
});

// Handler method names retained in public validation errors
export const KEYBOARD_CONTROLS_HANDLER_NAMES = Object.freeze({
    POINTER_DOWN : 'handlePointerDown',
    POINTER_MOVE : 'handlePointerMove',
    POINTER_END  : 'handlePointerEnd',
    KEY_DOWN     : 'handleKeyDown',
    KEY_UP       : 'handleKeyUp'
});

// Default numeric settings for movement and camera input
export const KEYBOARD_CONTROLS_DEFAULTS = Object.freeze({
    GROUND_Y                        : MATH_COMMON_VALUES.ZERO,
    AZIMUTH_RADIANS                 : MATH_COMMON_VALUES.ZERO,
    POLAR_RADIANS                   : -0.35,
    MIN_POLAR_RADIANS               : -1.25,
    MAX_POLAR_RADIANS               : 0.55,
    ROTATION_SPEED                  : MATH_COMMON_VALUES.UNIT,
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

// Public 'camelCase' option names mapped to their constructor defaults
export const KEYBOARD_CONTROLS_OPTION_DEFAULTS = Object.freeze({
    groundY                      : KEYBOARD_CONTROLS_DEFAULTS.GROUND_Y,
    azimuthRadians               : KEYBOARD_CONTROLS_DEFAULTS.AZIMUTH_RADIANS,
    polarRadians                 : KEYBOARD_CONTROLS_DEFAULTS.POLAR_RADIANS,
    minPolarRadians              : KEYBOARD_CONTROLS_DEFAULTS.MIN_POLAR_RADIANS,
    maxPolarRadians              : KEYBOARD_CONTROLS_DEFAULTS.MAX_POLAR_RADIANS,
    rotationSpeed                : KEYBOARD_CONTROLS_DEFAULTS.ROTATION_SPEED,
    moveSpeed                    : KEYBOARD_CONTROLS_DEFAULTS.MOVE_SPEED,
    runSpeedMultiplier           : KEYBOARD_CONTROLS_DEFAULTS.RUN_SPEED_MULTIPLIER,
    jumpSpeed                    : KEYBOARD_CONTROLS_DEFAULTS.JUMP_SPEED,
    gravity                      : KEYBOARD_CONTROLS_DEFAULTS.GRAVITY_ACCELERATION,
    bobbingAmplitudeWalk         : KEYBOARD_CONTROLS_DEFAULTS.BOBBING_AMPLITUDE_WALK,
    bobbingAmplitudeRun          : KEYBOARD_CONTROLS_DEFAULTS.BOBBING_AMPLITUDE_RUN,
    bobbingFrequencyWalk         : KEYBOARD_CONTROLS_DEFAULTS.BOBBING_FREQUENCY_WALK,
    bobbingFrequencyRun          : KEYBOARD_CONTROLS_DEFAULTS.BOBBING_FREQUENCY_RUN,
    bobbingPitchAmplitudeRadians : KEYBOARD_CONTROLS_DEFAULTS.BOBBING_PITCH_AMPLITUDE_RADIANS
});

// Pointer and movement calculation values
export const KEYBOARD_CONTROLS_VALUES = Object.freeze({
    ROTATION_RADIANS_PER_PIXEL : 0.005,
    ROTATE_POINTER_BUTTON      : MATH_COMMON_VALUES.ZERO,
    POINTER_ID_RESET           : -1,
    FORWARD_INPUT              : MATH_COMMON_VALUES.UNIT,
    BACKWARD_INPUT             : -1,
    NONE                       : MATH_COMMON_VALUES.ZERO,
    DEFAULT_SPEED_SCALE        : MATH_COMMON_VALUES.UNIT,
    INPUT_EPSILON              : 0.0001
});

// Movement action identifiers
export const KEYBOARD_CONTROLS_ACTIONS = Object.freeze({
    FORWARD  : 'forward',
    BACKWARD : 'backward',
    LEFT     : 'left',
    RIGHT    : 'right',
    RUN      : 'run',
    JUMP     : 'jump'
});

// Physical keyboard codes
export const KEYBOARD_CONTROLS_KEY_CODES = Object.freeze({
    FORWARD   : 'KeyW',
    BACKWARD  : 'KeyS',
    LEFT      : 'KeyA',
    RIGHT     : 'KeyD',
    RUN       : 'ShiftLeft',
    RUN_RIGHT : 'ShiftRight',
    JUMP      : 'Space'
});

// Fallback keyboard key names
export const KEYBOARD_CONTROLS_KEY_VALUES = Object.freeze({
    FORWARD  : 'w',
    BACKWARD : 's',
    LEFT     : 'a',
    RIGHT    : 'd',
    RUN      : 'shift',
    JUMP     : ' ',
    SPACEBAR : 'spacebar'
});

// Movement actions indexed by physical keyboard code
export const KEYBOARD_CONTROLS_CODE_TO_ACTION = Object.freeze({
    [KEYBOARD_CONTROLS_KEY_CODES.FORWARD]   : KEYBOARD_CONTROLS_ACTIONS.FORWARD,
    [KEYBOARD_CONTROLS_KEY_CODES.BACKWARD]  : KEYBOARD_CONTROLS_ACTIONS.BACKWARD,
    [KEYBOARD_CONTROLS_KEY_CODES.LEFT]      : KEYBOARD_CONTROLS_ACTIONS.LEFT,
    [KEYBOARD_CONTROLS_KEY_CODES.RIGHT]     : KEYBOARD_CONTROLS_ACTIONS.RIGHT,
    [KEYBOARD_CONTROLS_KEY_CODES.RUN]       : KEYBOARD_CONTROLS_ACTIONS.RUN,
    [KEYBOARD_CONTROLS_KEY_CODES.RUN_RIGHT] : KEYBOARD_CONTROLS_ACTIONS.RUN,
    [KEYBOARD_CONTROLS_KEY_CODES.JUMP]      : KEYBOARD_CONTROLS_ACTIONS.JUMP
});

// Movement actions indexed by fallback key name
export const KEYBOARD_CONTROLS_KEY_TO_ACTION = Object.freeze({
    [KEYBOARD_CONTROLS_KEY_VALUES.FORWARD]  : KEYBOARD_CONTROLS_ACTIONS.FORWARD,
    [KEYBOARD_CONTROLS_KEY_VALUES.BACKWARD] : KEYBOARD_CONTROLS_ACTIONS.BACKWARD,
    [KEYBOARD_CONTROLS_KEY_VALUES.LEFT]     : KEYBOARD_CONTROLS_ACTIONS.LEFT,
    [KEYBOARD_CONTROLS_KEY_VALUES.RIGHT]    : KEYBOARD_CONTROLS_ACTIONS.RIGHT,
    [KEYBOARD_CONTROLS_KEY_VALUES.RUN]      : KEYBOARD_CONTROLS_ACTIONS.RUN,
    [KEYBOARD_CONTROLS_KEY_VALUES.JUMP]     : KEYBOARD_CONTROLS_ACTIONS.JUMP,
    [KEYBOARD_CONTROLS_KEY_VALUES.SPACEBAR] : KEYBOARD_CONTROLS_ACTIONS.JUMP
});

// DOM input event names
export const KEYBOARD_CONTROLS_EVENTS = Object.freeze({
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

// DOM properties used to filter and control browser input
export const KEYBOARD_CONTROLS_DOM = Object.freeze({
    TOUCH_ACTION_NONE : 'none',
    INPUT             : 'INPUT',
    TEXTAREA          : 'TEXTAREA',
    SELECT            : 'SELECT'
});

// Validation messages and contextual error factories
export const KEYBOARD_CONTROLS_ERRORS = Object.freeze({
    OPTIONS_TYPE            : '`KeyboardControls` expects `options` as a plain object.',
    CAMERA_CONSTRUCTOR_TYPE : '`KeyboardControls` expects `cameraConstructor` as a function.',
    CONTROLS_NAME_TYPE      : '`KeyboardControls` expects `controlsName` as a non-empty string.',
    BOBBING_MODE_TYPE       : '`KeyboardControls` expects `bobbingMode` as an integer or null.',
    ABSTRACT_TRANSFORM      : '`KeyboardControls.applyCameraTransform` must be implemented in a derived class.',
    PERSON_OPTIONS_TYPE     : (name) => `\`${name}\` expects \`options\` as a plain object.`,
    CAMERA_TYPE             : (name, cameraType) => `\`${name}\` expects \`camera\` as a \`${cameraType}\` instance.`,
    TARGET_TYPE             : (name) => `\`${name}\` expects \`target\` as an \`Object3D\` instance.`,
    ELEMENT_TYPE            : (name) => `\`${name}\` expects \`element\` as an \`HTMLElement\`.`,
    NUMBER_PAIR             : (name, first, second) => `\`${name}\` expects \`${first}\` and \`${second}\` as numbers.`,
    NUMBER                  : (name, field) => `\`${name}\` expects \`${field}\` as a number.`,
    FINITE                  : (name, field) => `\`${name}\` expects \`${field}\` as a finite number.`,
    POSITIVE                : (name, field) => `\`${name}\` expects \`${field}\` as a positive number.`,
    NON_NEGATIVE            : (name, field) => `\`${name}\` expects \`${field}\` as a non-negative number.`,
    POLAR_RANGE             : (name) => `\`${name}\` expects \`minPolarRadians\` to be <= \`maxPolarRadians\`.`,
    FINITE_DELTA            : (name) => `\`${name}.update\` expects \`deltaSeconds\` as a finite number.`,
    NON_NEGATIVE_DELTA      : (name) => `\`${name}.update\` expects \`deltaSeconds\` as a non-negative number.`,
    FINITE_MOVEMENT         : (name) => `\`${name}.update\` cannot produce non-finite movement.`,
    ENABLED_TYPE            : (name) => `\`${name}.setEnabled\` expects \`enabled\` as a boolean.`,
    DISPOSED                : (name) => `\`${name}\` has been disposed.`,
    SET_CAMERA_TYPE         : (name, cameraType) => `\`${name}.setCamera\` expects a \`${cameraType}\` instance.`,
    SET_TARGET_TYPE         : (name) => `\`${name}.setTarget\` expects an \`Object3D\` instance.`,
    TARGET_ROTATION_TYPE    : (name) => `\`${name}.updateTargetRotation\` expects \`target\` as an \`Object3D\` instance.`,
    TARGET_ROTATION_ANGLE   : (name) => `\`${name}.updateTargetRotation\` expects \`azimuthRadians\` as a number.`,
    TRANSFORM_CAMERA_TYPE   : (name, cameraType) => `\`${name}.applyCameraTransform\` expects \`camera\` as a \`${cameraType}\` instance.`,
    TRANSFORM_TARGET_TYPE   : (name) => `\`${name}.applyCameraTransform\` expects \`target\` as an \`Object3D\` instance.`,
    POINTER_EVENT           : (name, method) => `\`${name}.#${method}\` expects \`event\` as an object.`,
    KEY_EVENT               : (name, method) => `\`${name}.#${method}\` expects \`event\` as an object.`,
    MOVEMENT_TYPE           : (context) => `\`${context}\` expects \`movement\` as an object.`,
    MOVEMENT_COMPONENTS     : (context) => `\`${context}\` expects \`movement.moveX\` and \`movement.moveZ\` as numbers.`,
    MOVEMENT_FLAG           : (context) => `\`${context}\` expects \`movement.isMoving\` as a boolean.`,
    MOVEMENT_SPEED          : (context) => `\`${context}\` expects \`movement.speed\` as a number.`,
    CAMERA_STATE_TYPE       : (context) => `\`${context}\` expects \`cameraState\` as an object.`,
    CAMERA_STATE_ANGLES     : (context) => `\`${context}\` expects \`cameraState.azimuthRadians\` and \`cameraState.polarRadians\` as numbers.`,
    CAMERA_STATE_BOBBING    : (context) => `\`${context}\` expects \`cameraState.bobbingOffset\` and \`cameraState.bobbingPitch\` as numbers.`
});
