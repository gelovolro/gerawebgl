import test                   from 'node:test';
import assert                 from 'node:assert/strict';
import * as ControlsConstants from '../../../core/constants/controls.js';

class ControlsConstantsTestFixtures {
    static EVENTS = Object.freeze({
        POINTER_DOWN         : 'pointerdown',
        POINTER_MOVE         : 'pointermove',
        POINTER_UP           : 'pointerup',
        POINTER_CANCEL       : 'pointercancel',
        LOST_POINTER_CAPTURE : 'lostpointercapture',
        CONTEXT_MENU         : 'contextmenu',
        WINDOW_BLUR          : 'blur'
    });

    static POINTER = Object.freeze({
        ROTATION_RADIANS_PER_PIXEL : 0.005,
        ROTATE_POINTER_BUTTON      : 0,
        POINTER_ID_RESET           : -1
    });

    static DOM = Object.freeze({ TOUCH_ACTION_NONE: 'none' });
}

test("Shared controls constants should preserve pointer input and browser event contracts", () => {
    // Arrange
    const expectedEvents  = ControlsConstantsTestFixtures.EVENTS;
    const expectedPointer = ControlsConstantsTestFixtures.POINTER;
    const expectedDom     = ControlsConstantsTestFixtures.DOM;
    const expectedFrozen  = true;

    // Act
    const events  = ControlsConstants.CONTROLS_EVENTS;
    const pointer = ControlsConstants.CONTROLS_POINTER;
    const dom     = ControlsConstants.CONTROLS_DOM;

    // Assert
    assert.deepEqual(events, expectedEvents);
    assert.deepEqual(pointer, expectedPointer);
    assert.deepEqual(dom, expectedDom);

    assert.equal(Object.isFrozen(events), expectedFrozen);
    assert.equal(Object.isFrozen(pointer), expectedFrozen);
    assert.equal(Object.isFrozen(dom), expectedFrozen);
});
