import test                               from 'node:test';
import assert                             from 'node:assert/strict';
import * as KeyboardControlsConstants     from '../../../core/constants/keyboard-controls.js';
import * as KeyboardControlsTestConstants from '../../test-constants/keyboard-controls.js';
import { MATH_NON_FINITE_VALUES }         from '../../test-constants/math.js';

class KeyboardControlsConstantsFixtures {
    static EXPECTED_FROZEN                 = true;
    static EXPECTED_OVERLAP                = 0;
    static EXPECTED_UNIQUE_ACTIONS         = 6;
    static EXPECTED_JUMP_KEY               = 'Space';
    static EXPECTED_JUMP_ACTION            = 'jump';
    static EXPECTED_BOBBING_AMPLITUDE_WALK = 0.05;
    static EXPECTED_BOBBING_AMPLITUDE_RUN  = 0.09;
    static EXPECTED_GRAVITY                = 9.8;
    static EXPECTED_POINTER_CANCEL         = 'pointercancel';
    static EXPECTED_LOST_CAPTURE           = 'lostpointercapture';
    static EXPECTED_NONE                   = 'none';

    static ALL_GROUPS = Object.freeze([
        KeyboardControlsConstants.KEYBOARD_CONTROLS_DEFAULTS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_DEFAULTS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_CODES,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_VALUES,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_CODE_TO_ACTION,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_TO_ACTION,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_EVENTS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_CONFIG,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_FIELDS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_BOUND_RULES,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_LISTENER_METHODS,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES,
        KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS
    ]);
}

test("'KeyboardControls' constants should expose frozen configuration groups", () => {
    // Arrange
    const groups   = KeyboardControlsConstantsFixtures.ALL_GROUPS;
    const expected = KeyboardControlsConstantsFixtures.EXPECTED_FROZEN;

    // Act
    const actual = groups.map((group) => Object.isFrozen(group));

    // Assert
    for (const isFrozen of actual) {
        assert.equal(isFrozen, expected);
    }
});

test("'KeyboardControls' actions should be unique and keyboard mapping should be consistent", () => {
    // Arrange
    const actions            = KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS;
    const keys               = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_CODES;
    const expectedCount      = KeyboardControlsConstantsFixtures.EXPECTED_UNIQUE_ACTIONS;
    const expectedJumpCode   = KeyboardControlsConstantsFixtures.EXPECTED_JUMP_KEY;
    const expectedJumpAction = KeyboardControlsConstantsFixtures.EXPECTED_JUMP_ACTION;

    // Act
    const actualUniqueCount = new Set(Object.values(actions)).size;
    const actualJumpCode    = keys.JUMP;
    const actualJumpAction  = actions.JUMP;

    // Assert
    assert.equal(actualUniqueCount, expectedCount);
    assert.equal(actualJumpCode, expectedJumpCode);
    assert.equal(actualJumpAction, expectedJumpAction);
});

test("'KeyboardControls' defaults should preserve movement and camera bobbing contracts", () => {
    // Arrange
    const defaults        = KeyboardControlsConstants.KEYBOARD_CONTROLS_DEFAULTS;
    const expectedWalk    = KeyboardControlsConstantsFixtures.EXPECTED_BOBBING_AMPLITUDE_WALK;
    const expectedRun     = KeyboardControlsConstantsFixtures.EXPECTED_BOBBING_AMPLITUDE_RUN;
    const expectedGravity = KeyboardControlsConstantsFixtures.EXPECTED_GRAVITY;

    // Act
    const actualWalk    = defaults.BOBBING_AMPLITUDE_WALK;
    const actualRun     = defaults.BOBBING_AMPLITUDE_RUN;
    const actualGravity = defaults.GRAVITY_ACCELERATION;

    // Assert
    assert.equal(actualWalk, expectedWalk);
    assert.equal(actualRun, expectedRun);
    assert.equal(actualGravity, expectedGravity);
    assert.deepEqual(defaults, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_DEFAULTS);
});

test("'KeyboardControls' option defaults should map every public field to its default value", () => {
    // Arrange
    const expected = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_OPTIONS;

    // Act
    const actual = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_DEFAULTS;

    // Assert
    assert.deepEqual(actual, expected);
    assert.equal(Object.isFrozen(actual), true);
});

test("'KeyboardControls' DOM and event names should preserve browser event contracts", () => {
    // Arrange
    const events         = KeyboardControlsConstants.KEYBOARD_CONTROLS_EVENTS;
    const dom            = KeyboardControlsConstants.KEYBOARD_CONTROLS_DOM;
    const expectedCancel = KeyboardControlsConstantsFixtures.EXPECTED_POINTER_CANCEL;
    const expectedLost   = KeyboardControlsConstantsFixtures.EXPECTED_LOST_CAPTURE;
    const expectedTouch  = KeyboardControlsConstantsFixtures.EXPECTED_NONE;

    // Act
    const actualCancel = events.POINTER_CANCEL;
    const actualLost   = events.LOST_POINTER_CAPTURE;
    const actualTouch  = dom.TOUCH_ACTION_NONE;

    // Assert
    assert.equal(actualCancel, expectedCancel);
    assert.equal(actualLost, expectedLost);
    assert.equal(actualTouch, expectedTouch);
    assert.deepEqual(events, KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_EVENTS);
});

test("'KeyboardControls' error message factories should produce valid contextual messages", () => {
    // Arrange
    const errors                = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS;
    const className             = 'KeyboardControls';
    const cameraName            = 'Camera';
    const field                 = 'targetHeight';
    const expectedFiniteError   = '`KeyboardControls` expects `targetHeight` as a finite number.';
    const expectedCameraError   = '`KeyboardControls` expects `camera` as a `Camera` instance.';
    const expectedDisposalError = '`KeyboardControls` has been disposed.';

    // Act
    const actualFiniteError   = errors.FINITE(className, field);
    const actualCameraError   = errors.CAMERA_TYPE(className, cameraName);
    const actualDisposalError = errors.DISPOSED(className);

    // Assert
    assert.equal(actualFiniteError, expectedFiniteError);
    assert.equal(actualCameraError, expectedCameraError);
    assert.equal(actualDisposalError, expectedDisposalError);
});

test("'KeyboardControls' option validation groups should remain immutable and non-overlapping", () => {
    // Arrange
    const fields              = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_FIELDS;
    const expectedPositive    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.POSITIVE;
    const expectedNonNegative = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_OPTION_FIELDS.NON_NEGATIVE;
    const expectedFrozen      = KeyboardControlsConstantsFixtures.EXPECTED_FROZEN;
    const expectedOverlap     = KeyboardControlsConstantsFixtures.EXPECTED_OVERLAP;

    // Act
    const actualPositive    = fields.POSITIVE;
    const actualNonNegative = fields.NON_NEGATIVE;
    const actualFrozen      = [Object.isFrozen(actualPositive), Object.isFrozen(actualNonNegative)];
    const actualOverlap     = actualPositive.filter((field) => actualNonNegative.includes(field)).length;

    // Assert
    assert.deepEqual(actualPositive, expectedPositive);
    assert.deepEqual(actualNonNegative, expectedNonNegative);
    assert.deepEqual(actualFrozen, [expectedFrozen, expectedFrozen]);
    assert.equal(actualOverlap, expectedOverlap);
});

test("'KeyboardControls' numeric validation rules should preserve their bound policies", () => {
    // Arrange
    const rules    = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_BOUND_RULES;
    const fields   = KeyboardControlsConstants.KEYBOARD_CONTROLS_OPTION_FIELDS;
    const isFrozen = KeyboardControlsConstantsFixtures.EXPECTED_FROZEN;
    const expected = [
        { fields: fields.POSITIVE     , allowZero: false },
        { fields: fields.NON_NEGATIVE , allowZero: true  }
    ];

    // Act
    const actual = rules.map(({ fields: ruleFields, allowZero }) => ({ fields: ruleFields, allowZero }));

    // Assert
    assert.deepEqual(actual, expected);
    assert.equal(Object.isFrozen(rules), isFrozen);
    rules.forEach((rule) => assert.equal(Object.isFrozen(rule), isFrozen));
});

test("'KeyboardControls' event registration constants should preserve stable DOM method names", () => {
    // Arrange
    const methods                = KeyboardControlsConstants.KEYBOARD_CONTROLS_LISTENER_METHODS;
    const handlers               = KeyboardControlsConstants.KEYBOARD_CONTROLS_HANDLER_NAMES;
    const config                 = KeyboardControlsConstants.KEYBOARD_CONTROLS_CONFIG;
    const expectedAddMethod      = 'addEventListener';
    const expectedRemoveMethod   = 'removeEventListener';
    const expectedPointerHandler = 'handlePointerMove';
    const expectedKeyHandler     = 'handleKeyDown';
    const expectedDefaultName    = 'KeyboardControls';

    // Act
    const actualAddMethod      = methods.ADD;
    const actualRemoveMethod   = methods.REMOVE;
    const actualPointerHandler = handlers.POINTER_MOVE;
    const actualKeyHandler     = handlers.KEY_DOWN;
    const actualDefaultName    = config.DEFAULT_NAME;

    // Assert
    assert.equal(actualAddMethod, expectedAddMethod);
    assert.equal(actualRemoveMethod, expectedRemoveMethod);
    assert.equal(actualPointerHandler, expectedPointerHandler);
    assert.equal(actualKeyHandler, expectedKeyHandler);
    assert.equal(actualDefaultName, expectedDefaultName);
});

test("'KeyboardControls' code and key lookup maps should reference the same public actions", () => {
    // Arrange
    const codes           = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_CODES;
    const keys            = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_VALUES;
    const actions         = KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS;
    const codeLookup      = KeyboardControlsConstants.KEYBOARD_CONTROLS_CODE_TO_ACTION;
    const keyLookup       = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_TO_ACTION;
    const expectedForward = actions.FORWARD;
    const expectedJump    = actions.JUMP;
    const expectedFrozen  = KeyboardControlsConstantsFixtures.EXPECTED_FROZEN;

    // Act
    const actualCodeForward = codeLookup[codes.FORWARD];
    const actualKeyForward  = keyLookup[keys.FORWARD];
    const actualCodeJump    = codeLookup[codes.JUMP];
    const actualLegacyJump  = keyLookup[keys.SPACEBAR];
    const actualFrozen      = [Object.isFrozen(codeLookup), Object.isFrozen(keyLookup)];

    // Assert
    assert.equal(actualCodeForward, expectedForward);
    assert.equal(actualKeyForward, expectedForward);
    assert.equal(actualCodeJump, expectedJump);
    assert.equal(actualLegacyJump, expectedJump);
    assert.deepEqual(actualFrozen, [expectedFrozen, expectedFrozen]);
});

test("'KeyboardControls' constants should preserve every documented movement and pointer value", () => {
    // Arrange
    const expected = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_VALUES;

    // Act
    const actual = KeyboardControlsConstants.KEYBOARD_CONTROLS_VALUES;

    // Assert
    assert.deepEqual(actual, expected);
});

test("'KeyboardControls' lookup tables should match the complete independent keyboard contract", () => {
    // Arrange
    const expectedActions = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_EXPECTED_ACTIONS;
    const expectedKeys    = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_FALLBACK_KEYS;
    const testKeys        = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_KEYS;

    /* eslint-disable indent */
    const expectedCodes = Object.fromEntries(
        Object.keys(expectedActions)
        .map((action) => [action, testKeys[action].code])
    );

    const expectedCodeLookup = Object.fromEntries(
        Object.keys(expectedActions)
        .map((action) => [expectedCodes[action], expectedActions[action]])
    );

    const expectedKeyLookup = Object.fromEntries(
        Object.keys(expectedActions)
        .map((action) => [expectedKeys[action], expectedActions[action]])
    );
    /* eslint-enable indent */

    expectedCodes.RUN_RIGHT                     = testKeys.RUN_RIGHT.code;
    expectedCodeLookup[expectedCodes.RUN_RIGHT] = expectedActions.RUN;
    expectedKeyLookup[expectedKeys.SPACEBAR]    = expectedActions.JUMP;

    // Act
    const actualActions    = KeyboardControlsConstants.KEYBOARD_CONTROLS_ACTIONS;
    const actualCodes      = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_CODES;
    const actualKeys       = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_VALUES;
    const actualCodeLookup = KeyboardControlsConstants.KEYBOARD_CONTROLS_CODE_TO_ACTION;
    const actualKeyLookup  = KeyboardControlsConstants.KEYBOARD_CONTROLS_KEY_TO_ACTION;

    // Assert
    assert.deepEqual(actualActions, expectedActions);
    assert.deepEqual(actualCodes, expectedCodes);
    assert.deepEqual(actualKeys, expectedKeys);
    assert.deepEqual(actualCodeLookup, expectedCodeLookup);
    assert.deepEqual(actualKeyLookup, expectedKeyLookup);
});

test("'KeyboardControls' should preserve the person controls validation contract", () => {
    // Arrange
    const name                 = 'FirstPersonControls';
    const expectedOptionsError = '`FirstPersonControls` expects `options` as a plain object.';
    const expectedContext      = undefined;
    const expectedFrozen       = true;
    const values               = KeyboardControlsTestConstants.KEYBOARD_CONTROLS_TEST_VALUES;
    const accepted             = [values.ZERO, ...MATH_NON_FINITE_VALUES];
    const rejected             = [null, undefined, false, '0'];
    const expectedAccepted     = true;
    const expectedRejected     = false;

    // Act
    const rules          = KeyboardControlsConstants.PERSON_CONTROLS_FRAME_VALIDATION;
    const optionsError   = KeyboardControlsConstants.KEYBOARD_CONTROLS_ERRORS.PERSON_OPTIONS_TYPE(name);
    const isFrozen       = Object.isFrozen(rules);
    const acceptsNumbers = accepted.every((value) => rules.isAzimuth(value));
    const acceptsOthers  = rejected.some((value) => rules.isAzimuth(value));

    // Assert
    assert.equal(isFrozen, expectedFrozen);
    assert.equal(rules.rotationContext, expectedContext);
    assert.equal(rules.transformContext, expectedContext);
    assert.equal(acceptsNumbers, expectedAccepted);
    assert.equal(acceptsOthers, expectedRejected);
    assert.equal(optionsError, expectedOptionsError);
});
