import test                                        from 'node:test';
import assert                                      from 'node:assert/strict';
import * as FirstPersonControlsConstants           from '../../../core/constants/first-person-controls.js';
import { FIRST_PERSON_CONTROLS_EXPECTED_DEFAULTS } from '../../test-constants/person-controls.js';

class FirstPersonControlsConstantsTestFixtures {
    static EXPECTED_NAMES = Object.freeze({
        CONTROLS          : 'FirstPersonControls',
        CAMERA            : 'FirstPersonCamera',
        EYE_HEIGHT        : 'eyeHeight',
        POLAR_RADIANS     : 'polarRadians',
        MIN_POLAR_RADIANS : 'minPolarRadians',
        MAX_POLAR_RADIANS : 'maxPolarRadians'
    });
}

test("'FirstPersonControls' should expose immutable view defaults and diagnostic names", () => {
    // Arrange
    const expectedDefaults = FIRST_PERSON_CONTROLS_EXPECTED_DEFAULTS;
    const expectedNames    = FirstPersonControlsConstantsTestFixtures.EXPECTED_NAMES;
    const expectedFrozen   = true;

    // Act
    const actualDefaults = FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_DEFAULTS;
    const actualNames    = FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_NAMES;
    const defaultsFrozen = Object.isFrozen(actualDefaults);
    const namesFrozen    = Object.isFrozen(actualNames);
    const validation     = FirstPersonControlsConstants.FIRST_PERSON_CONTROLS_FRAME_VALIDATION;
    const rulesFrozen    = Object.isFrozen(validation);
    const cameraName     = validation.cameraName;

    // Assert
    assert.deepEqual(actualDefaults, expectedDefaults);
    assert.deepEqual(actualNames, expectedNames);
    assert.equal(defaultsFrozen, expectedFrozen);
    assert.equal(namesFrozen, expectedFrozen);
    assert.equal(rulesFrozen, expectedFrozen);
    assert.equal(cameraName, expectedNames.CAMERA);
});
