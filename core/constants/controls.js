import { MATH_COMMON_VALUES } from './math.js';

// Pointer and focus events shared by camera controls
export const CONTROLS_EVENTS = Object.freeze({
    POINTER_DOWN         : 'pointerdown',
    POINTER_MOVE         : 'pointermove',
    POINTER_UP           : 'pointerup',
    POINTER_CANCEL       : 'pointercancel',
    LOST_POINTER_CAPTURE : 'lostpointercapture',
    CONTEXT_MENU         : 'contextmenu',
    WINDOW_BLUR          : 'blur'
});

// Pointer rotation and capture settings shared by camera controls
export const CONTROLS_POINTER = Object.freeze({
    ROTATION_RADIANS_PER_PIXEL : 0.005,
    POINTER_ID_RESET           : -1,
    ROTATE_POINTER_BUTTON      : MATH_COMMON_VALUES.ZERO
});

// Browser gesture policy while controls own the input element
export const CONTROLS_DOM = Object.freeze({
    TOUCH_ACTION_NONE : 'none'
});

// Methods used to attach and detach input handlers
export const CONTROLS_LISTENER_METHODS = Object.freeze({
    ADD    : 'addEventListener',
    REMOVE : 'removeEventListener'
});
